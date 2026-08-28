// Advertisement & Navigation safety
export const ADS = [
  "https://www.profitablecpmratenetwork.com/qz84e0h8y?key=2029482c6ef0c2147c966281ae64d915",
  "https://www.profitablecpmratenetwork.com/hzm7yr4w3x?key=caecfa9ec112acd23158b9e50631e07d",
  "https://omg10.com/4/10947779",
  "https://www.profitablecpmratenetwork.com/jvu5a7ng?key=ba1501f601cda393d057af55c53dfd50",
  "https://www.profitablecpmratenetwork.com/siimnpstrx?key=a7ce4652c96aa91daa6ff10d1bf94807",
  "https://omg10.com/4/10947782",
  "https://www.profitablecpmratenetwork.com/wrwng7eiq7?key=456a55bb6bc3c846214acd667b23c1d4",
  "https://www.profitablecpmratenetwork.com/sgri5heh?key=f7a9e6a818a1761f55964b9551142aa9",
  "https://omg10.com/4/10947773",
  "https://www.profitablecpmratenetwork.com/zqr3q9tp?key=34434aef756933ad6315f8ad477926da",
  "https://www.profitablecpmratenetwork.com/nvwjvdq3m?key=a476896c15c48a81fd241351f6312c91",
  "https://omg10.com/4/10947785",
  "https://www.profitablecpmratenetwork.com/kfst0wvn?key=fdbfec479a496c0a1306711789a6adea",
  "https://www.profitablecpmratenetwork.com/xhy0gpw9q?key=dc3963aab9470b6a660bc51262064e6b",
  "https://omg10.com/4/10947784",
  "https://www.profitablecpmratenetwork.com/hwkrerg2?key=42d7891a631a66dd4f293f546d490c02",
  "https://www.profitablecpmratenetwork.com/jtpz852c?key=7c4d233777d8da99a8e23aa2d6a268af",
  "https://omg10.com/4/10947772",
  "https://www.profitablecpmratenetwork.com/hs5rauiv?key=f3071d1f5e433621f9a13bd45a27e8cd",
  "https://omg10.com/4/10947777",
  "https://www.profitablecpmratenetwork.com/i2gpcj2b?key=9e069a97129b2338ec591c9d46bf2ea8",
  "https://www.profitablecpmratenetwork.com/ai5njm07ii?key=cce0c54155dfdeb917ceff0cd82a296c",
  "https://www.profitablecpmratenetwork.com/jit11yjtz8?key=2a27b2a173e5cbad8aab1c88851076e6",
  "https://omg10.com/4/10947775",
  "https://www.profitablecpmratenetwork.com/ce9wenbien?key=2efbc88b46584a241b8f2f2fa0a45d99",
  "https://omg10.com/4/10947780",
  "https://www.profitablecpmratenetwork.com/izd5hr6t?key=20a2a81d7a840484ce35653f75d53bde",
  "https://www.profitablecpmratenetwork.com/c6qh6zcr?key=97e891507e178c2dc4a3df60e6026c64",
  "https://www.profitablecpmratenetwork.com/e160dtdcue?key=64107318c76c8b0c1e10ce7bd8e3566b",
  "https://omg10.com/4/10947778",
  "https://www.profitablecpmratenetwork.com/vp8k6wy7kh?key=2bb49c606de199957b1813547d50c98b",
  "https://www.profitablecpmratenetwork.com/pcrctd4cs9?key=4e35d050ad21f6f4742bc25340121bbe",
  "https://www.profitablecpmratenetwork.com/jniayg5u?key=a2d9b6ff29446d01e68ea3a5da76e478",
];

let _adPool = [];
function _refill() {
  const _adsterra = ADS.filter(l => l.includes('profitablecpmratenetwork'));
  const _monetag = ADS.filter(l => l.includes('omg10'));
  const w = [..._adsterra, ..._adsterra, ..._monetag];
  for (let i = w.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [w[i], w[j]] = [w[j], w[i]];
  }
  _adPool = w;
}
_refill();

export function nextAd() {
  if (!_adPool.length) _refill();
  return _adPool.pop();
}

let _adBusy = false;
export function triggerAd() {
  if (_adBusy) return;
  _adBusy = true;
  setTimeout(() => {
    _adBusy = false;
    location.href = nextAd();
  }, 60);
}

// Card click er moto: new tab e targetUrl, current tab e ad redirect
export function triggerAdOpenUrl(targetUrl) {
  try { window.open(targetUrl, '_blank'); } catch (e) {}
  setTimeout(() => { location.href = nextAd(); }, 80);
}

export function triggerAdInNewTab() {
  if (_adBusy) return;
  _adBusy = true;
  setTimeout(() => {
    _adBusy = false;
    try {
      window.open(nextAd(), '_blank', 'noopener,noreferrer');
    } catch (e) {}
  }, 60);
}
