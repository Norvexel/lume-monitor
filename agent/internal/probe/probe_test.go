package probe

import (
	"context"
	"errors"
	"net"
	"strconv"
	"sync/atomic"
	"testing"
	"time"

	"github.com/MostlyCodex/lume-monitor/agent/internal/config"
	"github.com/MostlyCodex/lume-monitor/agent/internal/model"
)

func resetDNSCache() {
	dnsCacheMu.Lock()
	dnsCache = map[string]dnsCacheEntry{}
	dnsCacheMu.Unlock()
}

func TestFinishResultUsesMedianLatency(t *testing.T) {
	result := finishResult(model.ProbeResult{Kind: "tcp"}, []float64{10, 20, 30, 40, 100}, 5, 5)
	if result.DurationMS != 30 || !result.Success || !result.Complete {
		t.Fatalf("unexpected odd-count result: %+v", result)
	}
	result = finishResult(model.ProbeResult{Kind: "tcp"}, []float64{40, 10, 30, 20}, 5, 5)
	if result.DurationMS != 25 {
		t.Fatalf("unexpected even-count median: %+v", result)
	}
}

func TestFinishResultCountsSamplesForLossAndSuccess(t *testing.T) {
	result := finishResult(model.ProbeResult{Kind: "tcp"}, []float64{10, 12, 11, 13}, 5, 5)
	if result.Samples != 5 || result.AttemptedSamples != 5 || result.SuccessfulSamples != 4 || !result.Success {
		t.Fatalf("unexpected sample counts: %+v", result)
	}
	if result = finishResult(model.ProbeResult{Kind: "tcp"}, []float64{2}, 3, 3); result.Success {
		t.Fatalf("a TCP round with one of three connections must fail: %+v", result)
	}
	if result = finishResult(model.ProbeResult{Kind: "tcp"}, []float64{2, 3, 4}, 2, 5); result.Complete || result.Success {
		t.Fatalf("an interrupted round must be incomplete and failed: %+v", result)
	}
}

func TestRunTCPMeasuresLocalListener(t *testing.T) {
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer listener.Close()
	go func() {
		for index := 0; index < 3; index++ {
			connection, acceptErr := listener.Accept()
			if acceptErr != nil {
				return
			}
			_ = connection.Close()
		}
	}()
	port := listener.Addr().(*net.TCPAddr).Port
	result := runTCP(t.Context(), config.Probe{
		Name: "local_tcp", Label: "Local TCP", Kind: "tcp", Target: "127.0.0.1", Port: port,
		TimeoutSeconds: 2, ConnectTimeoutMS: 500, Samples: 3, SampleIntervalMS: 100,
	})
	if !result.Success || result.SuccessfulSamples != 3 || result.DurationMS < 0 {
		t.Fatalf("unexpected local TCP result on port %s: %+v", strconv.Itoa(port), result)
	}
	if time.Since(time.Unix(result.CheckedAt, 0)) > 2*time.Second {
		t.Fatalf("checked_at is stale: %+v", result)
	}
}

func TestRunTCPExcludesDNSLatencyAndCachesResolution(t *testing.T) {
	resetDNSCache()
	origResolve := resolveHost
	defer func() {
		resolveHost = origResolve
		resetDNSCache()
	}()

	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer listener.Close()
	go func() {
		for {
			connection, acceptErr := listener.Accept()
			if acceptErr != nil {
				return
			}
			_ = connection.Close()
		}
	}()

	var lookups atomic.Int32
	resolveHost = func(ctx context.Context, host string) ([]net.IPAddr, error) {
		lookups.Add(1)
		time.Sleep(120 * time.Millisecond)
		return []net.IPAddr{{IP: net.ParseIP("127.0.0.1")}}, nil
	}

	port := listener.Addr().(*net.TCPAddr).Port
	cfg := config.Probe{
		Name: "dns_tcp", Label: "DNS TCP", Kind: "tcp", Target: "probe.example.test", Port: port,
		TimeoutSeconds: 2, ConnectTimeoutMS: 500, Samples: 3, SampleIntervalMS: 30,
	}

	first := runTCP(t.Context(), cfg)
	if !first.Success || first.SuccessfulSamples != 3 {
		t.Fatalf("expected successful probe: %+v", first)
	}
	if first.DurationMS >= 80 {
		t.Fatalf("DNS lookup delay leaked into TCP RTT: %.2f ms", first.DurationMS)
	}

	second := runTCP(t.Context(), cfg)
	if !second.Success || lookups.Load() != 1 {
		t.Fatalf("expected cached DNS resolution (lookups=%d): %+v", lookups.Load(), second)
	}
}

func TestRunTCPDistinguishesDNSTimeoutFromResolutionFailure(t *testing.T) {
	resetDNSCache()
	origResolve := resolveHost
	defer func() {
		resolveHost = origResolve
		resetDNSCache()
	}()

	resolveHost = func(ctx context.Context, host string) ([]net.IPAddr, error) {
		<-ctx.Done()
		return nil, ctx.Err()
	}
	timedOut := runTCP(t.Context(), config.Probe{
		Name: "dns_timeout", Label: "DNS Timeout", Kind: "tcp", Target: "slow-dns.example.test", Port: 443,
		TimeoutSeconds: 2, ConnectTimeoutMS: 80, Samples: 3, SampleIntervalMS: 20,
	})
	if timedOut.AttemptedSamples != 0 || timedOut.Complete || timedOut.Success {
		t.Fatalf("DNS timeout must record zero attempted samples (not packet loss): %+v", timedOut)
	}

	resetDNSCache()
	resolveHost = func(ctx context.Context, host string) ([]net.IPAddr, error) {
		return nil, errors.New("no such host")
	}
	nxdomain := runTCP(t.Context(), config.Probe{
		Name: "dns_nx", Label: "DNS NX", Kind: "tcp", Target: "missing.example.test", Port: 443,
		TimeoutSeconds: 2, ConnectTimeoutMS: 200, Samples: 3, SampleIntervalMS: 20,
	})
	if nxdomain.AttemptedSamples != 3 || nxdomain.SuccessfulSamples != 0 || !nxdomain.Complete || nxdomain.Success {
		t.Fatalf("definitive DNS error must report unreachable target: %+v", nxdomain)
	}
}
