import type { DashboardLayout, LatestSnapshot, NodeSnapshot } from "../types";

/** Apply the browser-only node order without mutating the API snapshot. */
export function displayNodes(
  latest: LatestSnapshot | null,
  layout: DashboardLayout,
): NodeSnapshot[] {
  const preferred = new Map(layout.order.map((id, index) => [id, index]));
  const snapshots = new Map(latest?.nodes.map((node) => [node.id, node]));
  return [...(latest?.catalog.nodes ?? [])]
    .sort((a, b) => {
      const rank =
        (preferred.get(a.id) ?? Number.MAX_SAFE_INTEGER) -
        (preferred.get(b.id) ?? Number.MAX_SAFE_INTEGER);
      return (
        rank ||
        Number(a.order ?? 0) - Number(b.order ?? 0) ||
        a.label.localeCompare(b.label, "zh-CN")
      );
    })
    .map(
      (meta): NodeSnapshot =>
        snapshots.get(meta.id) ?? {
          ...meta,
          online: false,
          data_error: true,
          metrics: {},
          probes: [],
          services: [],
        },
    );
}

/**
 * 节点地区只显示配置里填写的地区（lumectl 的“国家 / 城市”），没填就留空。
 * 不用 country：那是 Cloudflare 按上报来源 IP 推断的国家代码，经代理上报的节点会显示成代理所在地。
 */
export function nodeRegion(node: Pick<NodeSnapshot, "region">) {
  const region = String(node.region ?? "").trim();
  return region === "unspecified" ? "" : region;
}

const REGION_TO_COUNTRY: [RegExp, string][] = [
  [/日本|东京|大阪|埼玉|千叶|福冈|名古屋|tokyo|osaka|japan|\bnrt\b|\bkix\b|\btyo\b|\bjp\b/i, "JP"],
  [
    /美国|洛杉矶|圣何塞|拉斯维加斯|西雅图|纽约|达拉斯|硅谷|凤凰城|芝加哥|迈阿密|阿什本|华盛顿|丹佛|亚特兰大|los angeles|las vegas|san jose|seattle|new york|dallas|silicon|phoenix|chicago|miami|ashburn|united states|usa|\bsjc\b|\blax\b|\bsea\b|\bnyc\b|\bus\b/i,
    "US",
  ],
  [/德国|法兰克福|柏林|慕尼黑|纽伦堡|germany|frankfurt|berlin|munich|\bfra\b|\bde\b/i, "DE"],
  [/新加坡|狮城|singapore|\bsin\b|\bsg\b/i, "SG"],
  [/香港|hong\s*kong|\bhkg\b|\bhk\b/i, "HK"],
  [/台湾|台北|高雄|台中|taiwan|taipei|\btpe\b|\btw\b/i, "TW"],
  [/韩国|首尔|釜山|仁川|korea|seoul|\bicn\b|\bkr\b/i, "KR"],
  [/英国|伦敦|曼彻斯特|united kingdom|london|britain|\blhr\b|\buk\b|\bgb\b/i, "GB"],
  [/荷兰|阿姆斯特丹|鹿特丹|netherlands|amsterdam|\bams\b|\bnl\b/i, "NL"],
  [/法国|巴黎|马赛|france|paris|\bcdg\b|\bfr\b/i, "FR"],
  [/加拿大|多伦多|温哥华|蒙特利尔|canada|toronto|vancouver|montreal|\bca\b/i, "CA"],
  [/澳大利亚|悉尼|墨尔本|australia|sydney|melbourne|\bsyd\b|\bau\b/i, "AU"],
  [
    /中国|北京|上海|广州|深圳|杭州|成都|南京|武汉|china|beijing|shanghai|guangzhou|shenzhen|\bcn\b/i,
    "CN",
  ],
  [/俄罗斯|莫斯科|圣彼得堡|哈巴罗夫斯克|russia|moscow|\bru\b/i, "RU"],
  [/瑞士|苏黎世|日内瓦|switzerland|zurich|\bch\b/i, "CH"],
  [/卢森堡|luxembourg|\blu\b/i, "LU"],
  [/瑞典|斯德哥尔摩|sweden|stockholm|\bse\b/i, "SE"],
  [/芬兰|赫尔辛基|finland|helsinki|\bfi\b/i, "FI"],
  [/马来西亚|吉隆坡|malaysia|kuala lumpur|\bmy\b/i, "MY"],
  [/印度|孟买|新德里|班加罗尔|india|mumbai|\bin\b/i, "IN"],
  [/越南|胡志明|河内|vietnam|\bvn\b/i, "VN"],
  [/泰国|曼谷|thailand|bangkok|\bth\b/i, "TH"],
  [/土耳其|伊斯坦布尔|turkey|istanbul|\btr\b/i, "TR"],
  [/爱尔兰|都柏林|ireland|dublin|\bie\b/i, "IE"],
  [/意大利|米兰|罗马|italy|milan|\bit\b/i, "IT"],
  [/西班牙|马德里|spain|madrid|\bes\b/i, "ES"],
  [/波兰|华沙|poland|warsaw|\bpl\b/i, "PL"],
  [/巴西|圣保罗|brazil|sao paulo|\bbr\b/i, "BR"],
  [/奥地利|维也纳|austria|vienna|\bat\b/i, "AT"],
  [/挪威|奥斯陆|norway|oslo|\bno\b/i, "NO"],
];

/**
 * 推断节点国旗对应的 ISO-3166 两字母国家/地区代码：
 * 优先按配置填写的 region 识别（避免经代理上报的节点被 Cloudflare 来源 IP 误判），无匹配时回退到 country。
 */
export function nodeCountryCode(node: Pick<NodeSnapshot, "region" | "country" | "label">): string {
  const region = nodeRegion(node);
  if (region) {
    for (const [pattern, code] of REGION_TO_COUNTRY) {
      if (pattern.test(region)) return code;
    }
  }
  const country = String(node.country ?? "")
    .trim()
    .toUpperCase();
  if (/^[A-Z]{2}$/.test(country)) return country;
  if (node.label) {
    for (const [pattern, code] of REGION_TO_COUNTRY) {
      if (pattern.test(node.label)) return code;
    }
  }
  return "";
}
