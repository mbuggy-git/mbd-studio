// The email a buyer gets after paying, styled to match the MBD Studio newsletter.
// Tables and inline styles only, for email clients. Images are served from
// public/email on the site, so publish new ones there before deploying this.
const HEAD = `'Space Grotesk', 'Helvetica Neue', Helvetica, Arial, sans-serif`;
const BODY = `'DM Sans', 'Helvetica Neue', Helvetica, Arial, sans-serif`;
const MONO = `'JetBrains Mono', ui-monospace, 'SF Mono', Menlo, Consolas, 'Roboto Mono', monospace`;
const label = (t: string, color: string, extra = "") =>
  `<p style="margin:0;font-family:${MONO};font-weight:700;font-size:11px;line-height:16px;letter-spacing:0.2em;text-transform:uppercase;color:${color};${extra}">${t}</p>`;
const T = `role="presentation" cellpadding="0" cellspacing="0" border="0"`;

// Adding a product: drop a new entry here too. Ebooks need a cover in public/email.
const COPY: Record<string, {
  label: string; name: string; sub: string; cta: string;
  cover?: string; // file name in public/email
  w?: number; // cover width in px
}> = {
  "ai-workflows": { label: "Ebook", name: "New AI Workflows", sub: "A Creative Handbook for Designers", cta: "Download your handbook →", cover: "cover-ai-workflows.png", w: 180 },
  "figma-to-claude": { label: "Ebook", name: "Claude &amp; Me", sub: "How to Switch From Figma Make to Claude Code", cta: "Download your guide →", cover: "cover-claude-and-me.png", w: 152 },
  "kit": { label: "Apps", name: "Brand Palette &amp; Creative Remix", sub: "", cta: "Open the apps →" },
};

export function purchaseEmail({ slug, url, site }: {
  slug: string; // a key of COPY
  url: string; // download link, or the buyer's personal /kit link
  site: string;
}): string {
  const p = COPY[slug], kit = slug === "kit";
  const img = `${site}/email`;
  const btn = `<a href="${url}" class="em-btn" style="display:inline-block;background-color:#F25AD0;color:#1D0F2B;font-family:${BODY};font-size:16px;font-weight:700;line-height:20px;text-decoration:none;padding:16px 24px;border-radius:9999px;white-space:nowrap">${p.cta}</a>`;
  const combo = (href: string) => `<a href="${href}"><img src="${img}/brand-palette-creative-remix.jpg" width="496" alt="The Brand Palette and Creative Remix apps" style="display:block;width:100%;height:auto;border:0;border-radius:20px"></a>`;
  const details = `${label(p.label, "#A58AF5")}
<h2 class="em-h2" style="margin:10px 0 0;font-family:${HEAD};font-size:28px;line-height:32px;font-weight:700;letter-spacing:-0.025em;color:#F4EEFC">${p.name}</h2>
${p.sub ? `<p style="margin:8px 0 0;font-family:${BODY};font-size:16px;line-height:24px;color:#B6A6D1">${p.sub}</p>` : ""}
<p style="margin:24px 0 0">${btn}</p>`;
  const card = kit
    ? `<tr><td style="padding:12px 12px 0">${combo(url)}</td></tr><tr><td style="padding:24px 28px 32px">${details}</td></tr>`
    : `<tr><td width="188" align="center" valign="middle" class="em-stack em-cover" style="padding:28px 0 28px 20px"><img src="${img}/${p.cover}" width="${p.w}" alt="${p.name} cover" class="em-center" style="display:block;width:${p.w}px;max-width:100%;height:auto;border:0"></td>
<td valign="middle" class="em-stack em-copy" style="padding:28px 20px 28px 16px">${details}</td></tr>`;
  const note = kit
    ? `This is your personal link, and it doesn't expire, so keep this email. Opening an app once on a device remembers you there. If you lose this email, enter your purchase email at <a href="${site}/kit" style="color:#F25AD0;text-decoration:underline">mbd.studio/kit</a> and the link will be re-sent.`
    : `This download link is valid for 7 days. If it expires or you have any trouble accessing it, just reply to this email and I'll send you a fresh link.`;
  const brand = `${site}/palette/brand`, remix = `${site}/palette/remix`;
  const more = kit ? "" : `
<tr><td class="em-px" style="padding:48px 40px 0">${label("Also from MBD Studio", "#B6A6D1", "border-top:1px solid #3A2A58;padding-top:20px")}</td></tr>
<tr><td class="em-px" style="padding:16px 40px 0"><table ${T} width="100%" bgcolor="#E4DAF6" style="background-color:#E4DAF6;border-radius:28px;border-collapse:separate;border-spacing:0;overflow:hidden">
<tr><td style="padding:12px 12px 0">${combo(brand)}</td></tr>
<tr><td style="padding:24px 28px 32px">${label("Free for 3 days", "#6B4FC4")}
<h2 class="em-h2" style="margin:10px 0 0;font-family:${HEAD};font-size:28px;line-height:32px;font-weight:700;letter-spacing:-0.025em;color:#33243F">Try Brand Palette &amp; Creative Remix</h2>
<p style="margin:14px 0 0;font-family:${BODY};font-size:16px;line-height:26px;color:#4A3A58">See for yourself what they can do. Brand Palette builds a brand from concept to prompt-ready briefs. Creative Remix combines style, influence and mood into concepts you wouldn't have reached on your own. No account, no AI credits. Keep both for $10.</p>
<p style="margin:24px 0 0"><a href="${brand}" class="em-btn em-app" style="display:inline-block;border:2px solid #33243F;color:#33243F;font-family:${BODY};font-size:15px;font-weight:700;line-height:20px;text-decoration:none;padding:12px 20px;border-radius:9999px;margin:0 8px 0 0">Try Brand Palette →</a><a href="${remix}" class="em-btn em-app" style="display:inline-block;border:2px solid #33243F;color:#33243F;font-family:${BODY};font-size:15px;font-weight:700;line-height:20px;text-decoration:none;padding:12px 20px;border-radius:9999px;margin:0 8px 0 0">Try Creative Remix →</a></p>
</td></tr></table></td></tr>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>Thanks for your purchase!</title>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;700&family=JetBrains+Mono:wght@700&family=Space+Grotesk:wght@700&display=swap" rel="stylesheet">
<style>
:root{color-scheme:light dark;supported-color-schemes:light dark}
body{margin:0;padding:0;background:#0E0819;font-synthesis:none}
@media only screen and (max-width:620px){
.em-px{padding-left:20px!important;padding-right:20px!important}
.em-h1{font-size:32px!important;line-height:36px!important}
.em-h2{font-size:26px!important;line-height:30px!important}
.em-btn{display:block!important;text-align:center!important}
.em-app{margin:0 0 12px!important}
.em-stack{display:block!important;width:100%!important;box-sizing:border-box!important}
.em-cover{padding:28px 24px 0!important;text-align:center!important}
.em-center{margin:0 auto!important}
.em-copy{padding:20px 24px 28px!important}
}
@media (prefers-color-scheme:dark){body,.em-bg{background:#0E0819!important}.em-card{background-color:#160D26!important}}
</style>
</head>
<body style="margin:0;padding:0;background:#0E0819">
<table ${T} class="em-bg" bgcolor="#0E0819" width="100%" style="background:#0E0819"><tr><td align="center" style="padding:24px 0">
<table ${T} class="em-card" bgcolor="#160D26" width="100%" style="background-color:#160D26;width:100%;max-width:600px;margin:0 auto;border-collapse:separate;border-spacing:0">
<tr><td style="display:none;max-height:0;overflow:hidden;font-size:1px;line-height:1px;color:#160D26;opacity:0">${kit ? "Your personal link to the apps is inside." : "Your download link is inside."}</td></tr>
<tr><td class="em-px" style="padding:28px 40px;border-bottom:1px solid #3A2A58"><table ${T} width="100%"><tr>
<td valign="middle"><a href="${site}/"><img src="${img}/logo.png" height="40" width="72" alt="MBD Studio" style="display:block;height:40px;width:72px;border:0;color:#F4EEFC"></a></td>
<td align="right" valign="middle">${label("Your order", "#B6A6D1")}</td></tr></table></td></tr>
<tr><td class="em-px" style="padding:40px 40px 0">${label("Thank you", "#A58AF5")}
<h1 class="em-h1" style="margin:12px 0 0;font-family:${HEAD};font-size:40px;line-height:42px;font-weight:700;letter-spacing:-0.03em;color:#F4EEFC">Thanks for your purchase!</h1>
<p style="margin:16px 0 0;font-family:${BODY};font-size:18px;line-height:28px;font-weight:300;color:#B6A6D1">${kit ? `<strong style="font-weight:700;color:#F4EEFC">${p.name}</strong> are ready to open.` : `Your copy of <strong style="font-weight:700;color:#F4EEFC">${p.name}</strong> is ready to download.`}</p></td></tr>
<tr><td class="em-px" style="padding:32px 40px 0"><table ${T} width="100%" bgcolor="#2A1A44" style="background-color:#2A1A44;border-radius:28px;border-collapse:separate;border-spacing:0;overflow:hidden">${card}</table></td></tr>
<tr><td class="em-px" style="padding:20px 40px 0"><p style="margin:0;font-family:${BODY};font-size:15px;line-height:24px;color:#B6A6D1">${note}</p></td></tr>${more}
<tr><td class="em-px" style="padding:44px 40px"><p style="margin:0;font-family:${BODY};font-size:17px;line-height:26px;color:#B6A6D1">Thank you for supporting MBD Studio.</p>
<p style="margin:6px 0 0;font-family:${HEAD};font-size:28px;line-height:32px;font-weight:700;letter-spacing:-0.02em;color:#F25AD0">Michelle</p></td></tr>
<tr><td class="em-px" bgcolor="#E4DAF6" style="padding:24px 40px;background-color:#E4DAF6"><p style="margin:0;font-family:${MONO};font-weight:700;font-size:11px;line-height:20px;letter-spacing:0.12em;text-transform:uppercase;color:#33243F"><a href="${site}/" style="color:#33243F;text-decoration:underline">MBD Studio</a><span style="color:#8A7BA3"> &nbsp;|&nbsp; </span><a href="https://youtube.com/@MakeDailyBread" style="color:#33243F;text-decoration:underline">YouTube</a></p></td></tr>
</table></td></tr></table>
</body>
</html>`;
}
