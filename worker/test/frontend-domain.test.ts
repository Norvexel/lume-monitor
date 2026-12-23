import { describe, expect, it } from "vitest";
import {
  despike,
  despikeWindow,
  formatLogRateTick,
  medianValue,
  RATE_LOG_FLOOR,
  rateLogAxis,
} from "../frontend/src/charts/series";
import { formatLoss } from "../frontend/src/domain/format";
import { normalizeLayout } from "../frontend/src/domain/layout";
import { displayNodes, nodeRegion } from "../frontend/src/domain/nodes";
import { aggregateMetricEnergy } from "../frontend/src/domain/probes";
import { trafficSummary } from "../frontend/src/domain/traffic";
import type {
  HistorySnapshot,
  LatestSnapshot,
  Probe,
} from "../frontend/src/types";

describe("frontend data boundaries", () => {
  it("formats loss without hiding sub-0.1% non-zero loss as 0%", () => {
    expect(formatLoss(0)).toBe("0%");
    expect(formatLoss(0.04)).toBe("<0.1%");
    expect(formatLoss(0.1)).toBe("0.1%");
    expect(formatLoss(0.26)).toBe("0.3%");
    expect(formatLoss(0.96)).toBe("1%");
    expect(formatLoss(5)).toBe("5%");
  });
  it("keeps only a valid node order and drops legacy display overrides", () => {
    const layout = normalizeLayout({
      brand: "  My Lume  ",
      background: "data:image/png;base64,AAAA",
      order: ["alpha", "alpha", "../bad"],
      nodes: { alpha: { label: "Alpha" } },
    });
    expect(layout).toEqual({ order: ["alpha"] });
  });
  it("applies local ordering without mutating monitoring data", () => {
    const latest: LatestSnapshot = {
      schema_version: 2,
      server_time: 1,
      catalog: {
        nodes: [
          { id: "a", label: "A", order: 1 },
          { id: "b", label: "B", order: 2 },
        ],
      },
      nodes: [
        { id: "a", label: "A", online: true, metrics: { cpu_percent: 12 } },
      ],
    };
    const before = JSON.stringify(latest);
    const nodes = displayNodes(
      latest,
      normalizeLayout({ order: ["b", "a"], nodes: { a: { label: "Custom" } } }),
    );
    expect(nodes.map((node) => node.id)).toEqual(["b", "a"]);
    expect(nodes[0].data_error).toBe(true);
    expect(nodes[1].label).toBe("A");
    expect(nodes[1].metrics.cpu_percent).toBe(12);
    expect(JSON.stringify(latest)).toBe(before);
  });
  it("shows cycle traffic only and leaves it unknown until the Agent reports it", () => {
    expect(trafficSummary({ network_valid: true })).toEqual({
      label: "周期流量",
      rx: "—",
      tx: "—",
      total: "—",
    });
    expect(
      trafficSummary({
        network_valid: true,
        traffic_cycle: { rx_bytes: 1024, tx_bytes: 1024 },
      }).total,
    ).toBe(
      trafficSummary({
        network_valid: true,
        traffic_cycle: { rx_bytes: 2048, tx_bytes: 0 },
      }).rx,
    );
    expect(
      trafficSummary({
        network_valid: false,
        traffic_cycle: { rx_bytes: 1024, tx_bytes: 0 },
      }).rx,
    ).toBe("—");
    expect(
      trafficSummary({
        network_valid: true,
        traffic_cycle: { rx_bytes: 1024, tx_bytes: 0 },
      }).rx,
    ).not.toBe("—");
  });
  it("does not count null latency or loss as a successful zero measurement", () => {
    const probe: Probe = { name: "carrier", kind: "tcp", samples: 5 };
    const history: HistorySnapshot = {
      schema_version: 2,
      server_time: 100000,
      hours: 24,
      selected_node: null,
      metrics: [],
      annotations: [],
      probes: [
        {
          node_id: "a",
          probe_name: "carrier",
          timestamp: 99000,
          latency_ms: null,
          packet_loss_percent: null,
        },
        {
          node_id: "a",
          probe_name: "carrier",
          timestamp: 99300,
          latency_ms: 120,
          packet_loss_percent: null,
        },
      ],
    };
    expect(
      aggregateMetricEnergy(
        "a",
        probe,
        "latency",
        history,
        history.server_time,
      ).at(-1)?.value,
    ).toBe(120);
    expect(
      aggregateMetricEnergy(
        "a",
        probe,
        "loss",
        history,
        history.server_time,
      ).at(-1)?.empty,
    ).toBe(true);
  });
});

describe("node region", () => {
  it("shows only the configured region and leaves it blank otherwise", () => {
    expect(nodeRegion({ region: "广州" })).toBe("广州");
    expect(nodeRegion({ region: "unspecified" })).toBe("");
    expect(nodeRegion({ region: "" })).toBe("");
  });
});

describe("chart series helpers", () => {
  it("computes median for odd and even arrays", () => {
    expect(medianValue([])).toBeNull();
    expect(medianValue([40, 10, 20])).toBe(20);
    expect(medianValue([40, 10, 20, 30])).toBe(25);
  });

  it("clips isolated latency spikes while keeping sustained rises and step edges", () => {
    const withSpike = [50, 51, 50, 420, 50, 51, 50];
    const smoothed = despike(withSpike, 7);
    expect(smoothed[3]).toBeLessThan(60);
    expect(smoothed[0]).toBe(50);

    const sustained = [50, 50, 50, 180, 182, 181, 183, 180, 50, 50, 50];
    const kept = despike(sustained, 7);
    expect(kept[4]).toBe(182);
    expect(kept[5]).toBe(181);

    const withNull = [50, null, 51, 350, 50, null, 51];
    expect(despike(withNull, 7)[1]).toBeNull();
    expect(despike(withNull, 7)[3]).toBeLessThan(60);

    expect(despikeWindow([{ x: 0 }, { x: 60 }, { x: 120 }])).toBe(7);
    expect(despikeWindow([{ x: 0 }, { x: 3600 }])).toBe(3);
  });

  it("builds binary-decade logarithmic rate axis rungs starting at 1 KB/s", () => {
    const idle = rateLogAxis(0, 400);
    expect(idle.minY).toBe(RATE_LOG_FLOOR);
    expect(idle.maxY).toBe(RATE_LOG_FLOOR * 10);
    expect(idle.ticks.map(formatLogRateTick)).toEqual(["1KB/s", "10KB/s"]);

    const burst = rateLogAxis(2048, 50 * 1024 * 1024);
    expect(burst.minY).toBe(RATE_LOG_FLOOR);
    expect(burst.maxY).toBe(100 * 1024 * 1024);
    expect(burst.ticks.length).toBeLessThanOrEqual(6);
    expect(formatLogRateTick(burst.ticks[0])).toBe("1KB/s");
    expect(formatLogRateTick(burst.ticks[burst.ticks.length - 1])).toBe("100MB/s");
  });
});
