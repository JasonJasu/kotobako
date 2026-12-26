// A short name for a browser and its device, from what it says about itself
export function deviceName(agent: string): string {
  const has = (list: [RegExp, string][]) => list.find(([re]) => re.test(agent))?.[1];
  const browser = has([[/Edg/, "Edge"], [/OPR\//, "Opera"], [/SamsungBrowser/, "Samsung Internet"], [/Firefox|FxiOS/, "Firefox"], [/Chrome|CriOS/, "Chrome"], [/Safari/, "Safari"]]);
  const system = has([[/iPhone/, "iPhone"], [/iPad/, "iPad"], [/Android/, "Android"], [/Windows/, "Windows"], [/Mac OS X/, "Mac"], [/CrOS/, "ChromeOS"], [/Linux/, "Linux"]]);
  return browser && system ? `${browser} on ${system}` : browser ?? system ?? "Unknown device";
}
