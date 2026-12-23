package probe

import (
	"context"
	"errors"
	"net"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/MostlyCodex/lume-monitor/agent/internal/config"
	"github.com/MostlyCodex/lume-monitor/agent/internal/model"
)

const (
	dnsCacheTTL   = 5 * time.Minute
	maxProbeAddrs = 3
)

type dnsCacheEntry struct {
	ips       []net.IP
	expiresAt time.Time
}

var (
	dnsCacheMu  sync.RWMutex
	dnsCache    = map[string]dnsCacheEntry{}
	resolveHost = func(ctx context.Context, host string) ([]net.IPAddr, error) {
		return net.DefaultResolver.LookupIPAddr(ctx, host)
	}
	nowFunc = time.Now
)

func resultMetadata(cfg config.Probe) model.ProbeResult {
	return model.ProbeResult{
		Name: cfg.Name, Label: cfg.Label, Category: cfg.Category, TargetNodeID: cfg.TargetNodeID,
		Kind: cfg.Kind, WarningMS: cfg.WarningMS, CriticalMS: cfg.CriticalMS,
		Severity: cfg.Severity, DisplayOrder: cfg.DisplayOrder,
	}
}

// A round succeeds when it completed and more than half of its samples
// succeeded; the reported latency is the median of the successful samples.
func finishResult(result model.ProbeResult, durations []float64, attempted int, requested int) model.ProbeResult {
	result.Samples = requested
	result.AttemptedSamples = attempted
	result.SuccessfulSamples = len(durations)
	result.Complete = attempted == requested
	result.Success = result.Complete && len(durations) > requested/2
	if count := len(durations); count > 0 {
		sorted := append([]float64(nil), durations...)
		sort.Float64s(sorted)
		result.DurationMS = (sorted[(count-1)/2] + sorted[count/2]) / 2
	}
	return result
}

func isTimeoutError(err error) bool {
	if err == nil {
		return false
	}
	if errors.Is(err, context.DeadlineExceeded) {
		return true
	}
	var netErr net.Error
	return errors.As(err, &netErr) && netErr.Timeout()
}

// resolveTargetIPs resolves host ahead of TCP dialing so DNS latency never
// pollutes handshake RTT. Returns (ips, timedOut, err):
//   - timedOut == true means DNS did not answer within timeout; the round is
//     recorded as incomplete/unattempted rather than target packet loss.
//   - err != nil with timedOut == false means definitive resolution failure
//     (unreachable target).
func resolveTargetIPs(ctx context.Context, host string, timeout time.Duration) ([]net.IP, bool, error) {
	cleaned := strings.Trim(strings.TrimSpace(host), "[]")
	if ip := net.ParseIP(cleaned); ip != nil {
		return []net.IP{ip}, false, nil
	}

	key := strings.ToLower(cleaned)
	now := nowFunc()
	dnsCacheMu.RLock()
	if entry, ok := dnsCache[key]; ok && now.Before(entry.expiresAt) && len(entry.ips) > 0 {
		ips := append([]net.IP(nil), entry.ips...)
		dnsCacheMu.RUnlock()
		return ips, false, nil
	}
	dnsCacheMu.RUnlock()

	lookupCtx, cancel := context.WithTimeout(ctx, timeout)
	defer cancel()
	addrs, err := resolveHost(lookupCtx, cleaned)
	if err != nil {
		if isTimeoutError(err) || errors.Is(lookupCtx.Err(), context.DeadlineExceeded) {
			return nil, true, err
		}
		return nil, false, err
	}

	ips := make([]net.IP, 0, maxProbeAddrs)
	seen := make(map[string]struct{}, maxProbeAddrs)
	for _, addr := range addrs {
		if addr.IP == nil {
			continue
		}
		text := addr.IP.String()
		if _, dup := seen[text]; dup {
			continue
		}
		seen[text] = struct{}{}
		ips = append(ips, addr.IP)
		if len(ips) >= maxProbeAddrs {
			break
		}
	}
	if len(ips) == 0 {
		return nil, false, errors.New("no resolved addresses")
	}

	dnsCacheMu.Lock()
	dnsCache[key] = dnsCacheEntry{
		ips:       append([]net.IP(nil), ips...),
		expiresAt: now.Add(dnsCacheTTL),
	}
	dnsCacheMu.Unlock()
	return ips, false, nil
}

type tcpSample struct {
	durationMS float64
	attempted  bool
	connected  bool
}

func dialResolved(ctx context.Context, ips []net.IP, port string, connectTimeout time.Duration) tcpSample {
	if ctx.Err() != nil {
		return tcpSample{}
	}
	attempted := false
	for _, ip := range ips {
		if ctx.Err() != nil {
			break
		}
		attempted = true
		attemptCtx, cancel := context.WithTimeout(ctx, connectTimeout)
		address := net.JoinHostPort(ip.String(), port)
		// Start timing strictly after DNS resolution and reset per candidate address
		// so a black-holed first address never inflates the next address's RTT.
		started := time.Now()
		dialer := net.Dialer{Timeout: connectTimeout}
		connection, err := dialer.DialContext(attemptCtx, "tcp", address)
		elapsed := time.Since(started)
		cancel()
		if err == nil {
			duration := float64(elapsed.Microseconds()) / 1000
			_ = connection.Close()
			return tcpSample{durationMS: duration, attempted: true, connected: true}
		}
	}
	return tcpSample{attempted: attempted}
}

func runTCP(parent context.Context, cfg config.Probe) model.ProbeResult {
	result := resultMetadata(cfg)
	result.CheckedAt = nowFunc().Unix()
	round, cancel := context.WithTimeout(parent, time.Duration(cfg.TimeoutSeconds)*time.Second)
	defer cancel()

	connectTimeout := time.Duration(cfg.ConnectTimeoutMS) * time.Millisecond
	ips, dnsTimedOut, dnsErr := resolveTargetIPs(round, cfg.Target, connectTimeout)
	if dnsErr != nil {
		if dnsTimedOut || round.Err() != nil {
			// Resolver timed out or round cancelled: do not fabricate target packet loss.
			return finishResult(result, nil, 0, cfg.Samples)
		}
		// Definitive resolution failure (e.g. NXDOMAIN): target unreachable.
		return finishResult(result, nil, cfg.Samples, cfg.Samples)
	}

	samples := make(chan tcpSample, cfg.Samples)
	port := strconv.Itoa(cfg.Port)
	for index := 0; index < cfg.Samples; index++ {
		delay := time.Duration(index*cfg.SampleIntervalMS) * time.Millisecond
		go func() {
			timer := time.NewTimer(delay)
			defer timer.Stop()
			select {
			case <-round.Done():
				samples <- tcpSample{}
				return
			case <-timer.C:
			}
			samples <- dialResolved(round, ips, port, connectTimeout)
		}()
	}

	durations := make([]float64, 0, cfg.Samples)
	attempted := 0
	for index := 0; index < cfg.Samples; index++ {
		sample := <-samples
		if sample.attempted {
			attempted++
		}
		if sample.connected {
			durations = append(durations, sample.durationMS)
		}
	}
	return finishResult(result, durations, attempted, cfg.Samples)
}

func Run(parent context.Context, probes []config.Probe) []model.ProbeResult {
	results := make([]model.ProbeResult, len(probes))
	semaphore := make(chan struct{}, 2)
	var wait sync.WaitGroup
	for index, cfg := range probes {
		wait.Add(1)
		go func() {
			defer wait.Done()
			semaphore <- struct{}{}
			defer func() { <-semaphore }()
			results[index] = runTCP(parent, cfg)
		}()
	}
	wait.Wait()
	return results
}
