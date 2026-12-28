"""Build the HyggeMakers static site.

Usage:  python3 src/build.py
Reads src/designs.json and writes HTML into docs/ (served by GitHub Pages).
To add a design: add an entry to designs.json (and its photo to docs/images/), then run the build again.
"""
import hashlib
import html
import json
import pathlib
from datetime import date

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "docs"

SITE = {
    "name": "HyggeMakers",
    "tagline": "Cozy handmade craft ideas and easy tutorials",
    "url": "https://hyggemakers.com",
    "base": "",                               # path prefix ("" on the custom domain)
    "pinterest": "https://www.pinterest.com/hyggemakers_claycraft/",
    "contact_email": "g2collective2001@gmail.com",
    "adsense_client": "",                     # TODO: e.g. "ca-pub-1234567890123456" after AdSense approval
    "year": date.today().year,
}

# Site sections. Each design in designs.json has "section" (default "clay").
# Design pages stay at /<slug>/ so links already pinned on Pinterest keep working;
# each section gets a hub page at /<key>/.
SECTIONS = {
    "clay": {
        "name": "Clay",
        "pinterest": "https://www.pinterest.com/hyggemakers_claycraft/",
        "title": "Clay Ideas",
        "h1": "Cozy clay ideas<br>you can make at home",
        "lead": "Air-dry and polymer clay designs. Pick one you love, see what you need, and follow an easy step-by-step tutorial.",
        "blurb": "Air-dry and polymer clay trinket dishes, ornaments, charms and cozy home decor.",
        "description": "Air-dry and polymer clay design ideas with materials lists, tips, and easy tutorials.",
        "empty": "New clay designs are on the way.",
    },
    "sashiko": {
        "name": "Sashiko",
        "pinterest": "https://www.pinterest.com/hyggemakers_sashiko/",
        "title": "Sashiko Ideas",
        "h1": "Calm sashiko stitching<br>for beginners",
        "lead": "Japanese sashiko patterns and visible mending ideas. Pick a design, see what you need, and follow an easy step-by-step tutorial.",
        "blurb": "Japanese running-stitch patterns, visible mending and simple stitched gifts.",
        "description": "Sashiko embroidery patterns and visible mending ideas with materials lists, tips, and easy tutorials.",
        "empty": "The first sashiko patterns are coming soon. Check back shortly!",
    },
    # Sections with "soon": True show a "Coming soon" page. When the first design is ready, remove the flag.
    "macrame": {
        "name": "Macrame",
        "soon": True,
        "title": "Macrame Ideas",
        "h1": "Macrame is<br>coming soon",
        "lead": "Easy knotted wall hangings, plant hangers and cozy home decor for beginners. We are getting the first designs ready.",
        "blurb": "Knotted wall hangings, plant hangers and cozy home decor.",
        "description": "Macrame ideas and easy tutorials for beginners are coming soon to HyggeMakers.",
        "empty": "Coming soon",
    },
    "paper-crafts": {
        "name": "Paper Crafts",
        "soon": True,
        "title": "Paper Craft Ideas",
        "h1": "Paper crafts are<br>coming soon",
        "lead": "Simple things to make from paper, from handmade books and cards to decorations. We are getting the first designs ready.",
        "blurb": "Handmade books, cards, decorations and more made from paper.",
        "description": "Paper craft ideas and easy tutorials for beginners are coming soon to HyggeMakers.",
        "empty": "Coming soon",
    },
}


def sec_of(d):
    return d.get("section", "clay")


def pin_url(section=None):
    return (SECTIONS.get(section) or {}).get("pinterest") or SITE["pinterest"]

e = html.escape

# Cache-busting: the stylesheet URL changes whenever style.css changes,
# so browsers never mix new HTML with an old cached stylesheet.
CSS_VER = hashlib.md5((ROOT / "docs" / "css" / "style.css").read_bytes()).hexdigest()[:8]


# Sashiko pattern maker (interactive tool). Change the name here and rebuild; the address stays the same.
MAKER = {
    "name": "Sashiko Pattern Maker",
    "slug": "sashiko-pattern-maker",
    "description": "Free sashiko pattern maker and thread calculator. Choose a traditional pattern, make hitomezashi from a name, "
                   "or draw your own, then print it full size.",
}


def asset(rel):
    """Asset URL with a cache-busting version."""
    return f"/{rel}?v={hashlib.md5((OUT / rel).read_bytes()).hexdigest()[:8]}"


def fmt_date(iso):
    return date.fromisoformat(iso).strftime("%B %-d, %Y")


def ad_slot(name):
    # Before approval this shows a soft placeholder. After approval, the AdSense
    # auto-ads script in <head> fills the page, or paste a unit's <ins> code here.
    if SITE["adsense_client"]:
        return (f'<div class="ad ad-{name}"><span class="ad-label">Advertisement</span>'
                f'<ins class="adsbygoogle" style="display:block" data-ad-client="{SITE["adsense_client"]}" '
                f'data-ad-format="auto" data-full-width-responsive="true"></ins>'
                f'<script>(adsbygoogle=window.adsbygoogle||[]).push({{}});</script></div>')
    return f'<div class="ad ad-{name} ad-placeholder"><span class="ad-label">Advertisement</span></div>'


def picture(d, cls="hero-img"):
    if d.get("image") and cls == "hero-img" and d.get("image_full"):
        return f'<img class="{cls} full" src="/images/{e(d["image"])}" alt="{e(d["image_alt"])}">'
    if d.get("image"):
        return f'<img class="{cls}" src="/images/{e(d["image"])}" alt="{e(d["image_alt"])}" loading="lazy">'
    return (f'<div class="{cls} img-placeholder" role="img" aria-label="{e(d["image_alt"])}">'
            f'<span>{e(d["category"])}</span></div>')


def sec_logo(key, cls, size):
    """A section's logo. Decorative: the section name is always written next to it."""
    return f'<img class="{cls}" src="{asset(f"images/logo/{key}.svg")}" alt="" width="{size}" height="{size}">'


def brand():
    """Main logo in one line (four-craft mark + wordmark) for the header."""
    return (f'<a class="logo" href="/" aria-label="{SITE["name"]} home">'
            f'<img class="logo-mark" src="{asset("images/logo/mark.svg")}" alt="" width="50" height="50">'
            f'<img class="logo-word" src="{asset("images/logo/wordmark.svg")}" alt="{SITE["name"]}" width="103" height="47"></a>')


def section_nav(section):
    """Section logos in the header; the name unfolds on hover, focus, and always shows on touch screens."""
    return "".join(
        f'<a class="sec-link link-{k}{" on" if k == section else ""}" href="/{k}/"'
        f'{" aria-current=" + chr(34) + "true" + chr(34) if k == section else ""}>'
        f'{sec_logo(k, "sec-logo", 46)}<span class="sec-name">{e(S["name"])}</span></a>'
        for k, S in SECTIONS.items())


def page(title, description, body, canonical, extra_head="", section=None):
    ads = ""
    if SITE["adsense_client"]:
        ads = (f'<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js'
               f'?client={SITE["adsense_client"]}" crossorigin="anonymous"></script>')
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(description)}">
<link rel="canonical" href="{SITE['url']}{canonical}">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(description)}">
<meta property="og:type" content="article">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800&display=swap" rel="stylesheet">
<link rel="icon" href="{asset('favicon.svg')}" type="image/svg+xml">
<link rel="apple-touch-icon" href="{asset('apple-touch-icon.png')}">
<link rel="stylesheet" href="/css/style.css?v={CSS_VER}">
{ads}
{extra_head}
</head>
<body class="theme-{section or 'site'}">
<a class="skip" href="#main">Skip to content</a>
<header class="site-header">
  <div class="wrap header-inner">
    {brand()}
    <nav class="nav-sections" aria-label="Sections">
      {section_nav(section)}
    </nav>
    <nav class="nav">
      <a class="nav-extra" href="/about/">About</a>
      <a class="nav-extra" href="/contact/">Contact</a>
      <a class="pin-btn" href="{pin_url(section)}" target="_blank" rel="noopener">Pinterest</a>
    </nav>
  </div>
</header>
<main id="main">
{body}
</main>
<footer class="site-footer">
  <div class="wrap footer-inner">
    <div>
      <a class="logo-full" href="/"><img src="{asset('images/logo/main.svg')}" alt="{SITE['name']}" width="140" height="150" loading="lazy"></a>
      <p>{SITE['tagline']}.</p>
    </div>
    <nav class="footer-nav">
      {"".join(f'<a href="/{k}/">{e(S["name"])}</a>' for k, S in SECTIONS.items())}
      <a href="/{MAKER['slug']}/">Pattern maker</a>
      <a href="/about/">About</a>
      <a href="/contact/">Contact</a>
      <a href="/privacy-policy/">Privacy Policy</a>
      <a href="/terms/">Terms of Use</a>
    </nav>
  </div>
  <p class="copy">&copy; {SITE['year']} {SITE['name']}. All rights reserved.</p>
</footer>
</body>
</html>
"""


def card(d):
    return f"""<a class="card card-{sec_of(d)}" href="/{d['slug']}/">
  {picture(d, 'card-img')}
  <div class="card-body">
    <span class="tag">{e(d['category'])}</span>
    <h3>{e(d['title'])}</h3>
    <p>{e(d['summary'])}</p>
    <span class="meta">{e(d['difficulty'])} &middot; {e(d['time'])}</span>
  </div>
</a>"""


def design_page(d, designs, i):
    li = lambda items: "".join(f"<li>{e(x)}</li>" for x in items)
    if d.get("tutorial_url"):
        tut = (f'<a class="btn" href="{e(d["tutorial_url"])}" target="_blank" rel="noopener">'
               f'{e(d["tutorial_label"])} &rarr;</a>')
    else:
        tut = '<p class="muted">Tutorial link coming soon.</p>'
    ideas = d.get("ideas", [])
    if ideas:
        word = d.get("ideas_word", "ideas")
        jump = f'<a class="jump" href="#ideas">Jump to the {len(ideas)} {e(word)} &darr;</a>'
        blocks = []
        for n, it in enumerate(ideas, 1):
            blocks.append(f'''<section class="idea" id="idea-{n}">
    <h3><span class="num">{n}</span>{e(it["name"])}</h3>
    <img class="idea-img" src="/images/{e(it["image"])}" alt="{e(it["image_alt"])}" loading="lazy">
    <p class="idea-about">{e(it["about"])}</p>
    <ol class="steps">{li(it["steps"])}</ol>
  </section>''')
            if n % 3 == 0 and n < len(ideas):
                blocks.append(ad_slot(f"idea{n}"))
        ideas_html = f'<section id="ideas"><h2>{e(d.get("ideas_title", f"The {len(ideas)} Ideas, Step by Step"))}</h2>{"".join(blocks)}</section>'
        tut_html = ""
    elif not d.get("tutorial_url") and d.get("guide"):
        jump = ""
        ideas_html = ""
        tut_html = ""
    else:
        jump = '<a class="jump" href="#tutorial">Jump to tutorial &darr;</a>'
        ideas_html = ""
        tut_html = f'''<section class="tutorial" id="tutorial">
    <h2>Step-by-Step Tutorial</h2>
    <p>Follow the full tutorial for every step, with close-ups of every step.</p>
    {tut}
  </section>'''
    dl = d.get("download")
    if dl:
        dl_html = (f'<div class="download"><a class="btn" href="{e(dl["url"])}" download>{e(dl["label"])} &darr;</a>'
                   f'<p class="muted">{e(dl.get("note", ""))}</p></div>')
        jump = dl_html + jump
        ideas_html += dl_html
    faq = "".join(f"<details><summary>{e(q)}</summary><p>{e(a)}</p></details>" for q, a in d.get("faq", []))
    sec = sec_of(d)
    S = SECTIONS[sec]
    same = [x for x in designs if sec_of(x) == sec]   # related + prev/next stay inside the section
    related = [x for x in same if x is not d][:3]
    j = same.index(d)
    prev_d = same[j - 1] if j > 0 else None
    next_d = same[j + 1] if j + 1 < len(same) else None
    pn = '<nav class="prevnext">'
    pn += f'<a href="/{prev_d["slug"]}/"><small>Previous</small>{e(prev_d["title"])}</a>' if prev_d else "<span></span>"
    pn += f'<a class="next" href="/{next_d["slug"]}/"><small>Next</small>{e(next_d["title"])}</a>' if next_d else "<span></span>"
    pn += "</nav>"

    sz = d.get("sizes")
    if sz:
        th = "".join(f"<th>{e(h)}</th>" for h in sz["head"])
        trs = "".join("<tr>" + "".join(f"<td>{e(c)}</td>" for c in r) + "</tr>" for r in sz["rows"])
        note = f'<p class="muted">{e(sz["note"])}</p>' if sz.get("note") else ""
        sizes_html = f'<h2>{e(sz["title"])}</h2><div class="tablewrap"><table class="sizes"><thead><tr>{th}</tr></thead><tbody>{trs}</tbody></table></div>{note}'
    else:
        sizes_html = ""

    facts_list = d.get("facts") or [
        ["Difficulty", d["difficulty"]], ["Time", d["time"]],
        [d.get("drying_label", "Drying"), d["drying"]], ["Cost", d["cost"]]]
    facts = "".join(f"<li><small>{e(k)}</small>{e(v)}</li>" for k, v in facts_list)

    schema = {
        "@context": "https://schema.org", "@type": "HowTo", "name": d["title"],
        "description": d["summary"], "totalTime": None,
        "supply": [{"@type": "HowToSupply", "name": m} for m in d["materials"]],
        "step": [{"@type": "HowToStep", "text": x} for x in d["steps"]],
    }
    schema.pop("totalTime")
    head = f'<script type="application/ld+json">{json.dumps(schema)}</script>'

    body = f"""<article class="wrap post">
  <nav class="crumbs"><a href="/">Home</a> / <a href="/{sec}/">{S['name']}</a> / <span>{e(d['category'])}</span></nav>
  <h1>{e(d['title'])}</h1>
  <p class="date">{fmt_date(d['date'])}</p>
  {picture(d)}
  <div class="intro">{"".join(f"<p>{e(p)}</p>" for p in d['intro'])}</div>

  <ul class="facts">{facts}</ul>

  {jump}

  {ad_slot('top')}

  <h2>What You'll Need</h2>
  <ul class="checklist">{li(d['materials'])}</ul>

  {sizes_html}

  <h2>{e(d.get("details_title", "Important Details"))}</h2>
  <ul class="notes">{li(d['details'])}</ul>

  {ad_slot('middle')}

  <h2>{e(d.get("steps_title", "How It's Made (Quick Overview)"))}</h2>
  <ol class="steps">{li(d['steps'])}</ol>

  {ideas_html}
  {tut_html}

  {f'<h2>Questions</h2><div class="faq">{faq}</div>' if faq else ''}

  {maker_banner(d) if sec == "sashiko" else ""}

  {ad_slot('bottom')}

  <section class="related">
    <h3>More {S['name']} Ideas You'll Love</h3>
    <div class="grid small">{"".join(card(x) for x in related)}</div>
  </section>
  {pn}
</article>"""
    return page(f"{d['title']} | {SITE['name']}", d["summary"], body, f"/{d['slug']}/", head, sec)


def maker_banner(design=None):
    """Link to the pattern maker. A design's "maker" field opens it with matching settings."""
    link = f"/{MAKER['slug']}/" + (f"#{design['maker']}" if design and design.get("maker") else "")
    text = ("Set your own size, see how much thread you need, and print this pattern full size."
            if design and design.get("maker") else
            "Pick or draw a sashiko pattern, set your size, see how much thread you need, and print it full size.")
    return (f'<a class="maker-banner" href="{e(link)}"><span><b>Free {MAKER["name"]}</b>'
            f'<span>{text}</span></span><span class="go">Open the tool &rarr;</span></a>')


def maker_page(sashiko):
    body = (ROOT / "src" / "maker.html").read_text(encoding="utf-8")
    related = [d for d in sashiko if d["category"] == "Sashiko Patterns"][:3]
    for key, value in {"NAME": MAKER["name"], "AD_TOP": ad_slot("top"), "AD_MIDDLE": ad_slot("middle"),
                       "AD_BOTTOM": ad_slot("bottom"), "RELATED": "".join(card(d) for d in related)}.items():
        body = body.replace("{{" + key + "}}", value)
    body += f'<script src="{asset("js/sashiko-core.js")}"></script>\n<script src="{asset("js/sashiko-maker.js")}"></script>'
    schema = {"@context": "https://schema.org", "@type": "WebApplication", "name": MAKER["name"],
              "url": f"{SITE['url']}/{MAKER['slug']}/", "description": MAKER["description"],
              "applicationCategory": "DesignApplication", "operatingSystem": "Any",
              "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"}}
    head = (f'<link rel="stylesheet" href="{asset("css/maker.css")}">\n'
            f'<script type="application/ld+json">{json.dumps(schema)}</script>')
    return page(f"{MAKER['name']} & Thread Calculator (Free) | {SITE['name']}", MAKER["description"],
                body, f"/{MAKER['slug']}/", head, "sashiko")


def simple_page(slug, title, description, inner):
    body = f'<article class="wrap post prose"><h1>{e(title)}</h1>{inner}</article>'
    return page(f"{title} | {SITE['name']}", description, body, f"/{slug}/")


def write(rel, content):
    if rel.endswith(".html"):
        content = content.replace('href="/', f'href="{SITE["base"]}/').replace('src="/', f'src="{SITE["base"]}/')
    p = OUT / rel
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(content, encoding="utf-8")


def main():
    designs = json.loads((ROOT / "src" / "designs.json").read_text(encoding="utf-8"))
    designs.sort(key=lambda d: d["date"], reverse=True)

    def grid_with_chips(items):
        cats = sorted({d["category"] for d in items})
        chips = ""
        if len(cats) > 1:
            chips = '<div class="chips"><button class="chip active" data-cat="all">All</button>' + "".join(
                f'<button class="chip" data-cat="{e(c)}">{e(c)}</button>' for c in cats) + "</div>"
        cards = "".join(card(d).replace('<a class="card', f'<a data-cat="{e(d["category"])}" class="card', 1)
                        for d in items)
        return (chips or '<div class="chips-gap"></div>') + f'<div class="grid">{cards}</div>'

    chip_js = """<script>
document.querySelectorAll('.chip').forEach(function(b){b.onclick=function(){
  document.querySelectorAll('.chip').forEach(function(x){x.classList.remove('active')});b.classList.add('active');
  var c=b.dataset.cat;document.querySelectorAll('.grid .card').forEach(function(k){k.style.display=(c==='all'||k.dataset.cat===c)?'':'none'});
}});
</script>"""

    by_sec = {k: [d for d in designs if sec_of(d) == k] for k in SECTIONS}

    # section hubs: /clay/, /sashiko/, ...
    for key, S in SECTIONS.items():
        items = by_sec[key]
        if S.get("soon"):
            others = " ".join(f'<a class="btn btn-{k}" href="/{k}/">{e(o["name"])} designs</a>'
                              for k, o in SECTIONS.items() if not o.get("soon"))
            soon = f"""<section class="hero hero-{key} hero-soon">
  <div class="wrap">
    {sec_logo(key, "soon-logo", 150)}
    <h1>{S['h1']}</h1>
    <p>{e(S['lead'])}</p>
    <p class="soon-more">Until then, take a look at what is ready to make:</p>
    <div class="soon-btns">{others}</div>
  </div>
</section>"""
            # nothing to index yet, so search engines are asked to skip it until designs arrive
            write(f"{key}/index.html", page(f"{S['title']} (Coming Soon) | {SITE['name']}", S["description"], soon,
                                            f"/{key}/", '<meta name="robots" content="noindex, follow">', section=key))
            continue
        inner = grid_with_chips(items) if items else f'<p class="empty">{e(S["empty"])}</p>'
        hub = f"""<section class="hero hero-{key}">
  <div class="wrap">
    {sec_logo(key, "hero-logo", 92)}
    <h1>{S['h1']}</h1>
    <p>{e(S['lead'])}</p>
  </div>
</section>
<section class="wrap">
  {maker_banner() if key == "sashiko" else ""}
  {inner}
  {ad_slot('home')}
</section>
{chip_js if items else ''}"""
        write(f"{key}/index.html", page(f"{S['title']} | {SITE['name']}", S["description"], hub, f"/{key}/", section=key))

    # home: section tiles + latest designs
    tiles = "".join(f"""<a class="sec-tile tile-{key}" href="/{key}/">
      {sec_logo(key, "tile-logo", 96)}
      <span class="tile-name">{e(S['name'])}</span>
      <span class="tile-blurb">{e(S['blurb'])}</span>
      <span class="tile-count">{f"{len(by_sec[key])} design{'s' if len(by_sec[key]) != 1 else ''}" if by_sec[key] else "Coming soon"}{" &rarr;" if by_sec[key] else ""}</span>
    </a>""" for key, S in SECTIONS.items())
    latest = "".join(card(d) for d in designs[:9])
    home = f"""<section class="hero hero-site">
  <div class="wrap">
    <h1>Cozy handmade craft ideas<br>you can make at home</h1>
    <p>Pick a craft, choose a design you love, see what you need, and follow an easy step-by-step tutorial.</p>
  </div>
</section>
<section class="wrap">
  <div class="sec-tiles">{tiles}</div>
  <h2 class="section-title">Latest designs</h2>
  <div class="grid">{latest}</div>
  {ad_slot('home')}
</section>"""
    write("index.html", page(f"{SITE['name']} | {SITE['tagline']}",
                             "Cozy handmade craft ideas: clay and sashiko designs with materials lists, tips, and easy tutorials.",
                             home, "/"))

    for d in designs:
        sec_items = by_sec[sec_of(d)]
        write(f"{d['slug']}/index.html", design_page(d, sec_items, sec_items.index(d)))

    write(f"{MAKER['slug']}/index.html", maker_page(by_sec["sashiko"]))

    nf = ('<section class="wrap post prose" style="text-align:center"><h1>Page not found</h1>'
          '<p>Sorry, this page does not exist or was moved.</p><p><a class="btn" href="/clay/">Clay designs</a> <a class="btn btn-sashiko" href="/sashiko/">Sashiko designs</a></p></section>')
    write("404.html", page(f"Page not found | {SITE['name']}", "Page not found.", nf, "/404.html"))

    for slug, (title, desc, inner) in PAGES.items():
        write(f"{slug}/index.html", simple_page(slug, title, desc, inner))

    urls = ["/"] + [f"/{k}/" for k, S in SECTIONS.items() if not S.get("soon")] + [f"/{MAKER['slug']}/"] + [f"/{d['slug']}/" for d in designs] + [f"/{s}/" for s in PAGES]
    sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    sitemap += "".join(f"  <url><loc>{SITE['url']}{u}</loc></url>\n" for u in urls) + "</urlset>\n"
    write("sitemap.xml", sitemap)
    write("CNAME", "hyggemakers.com\n")
    write("robots.txt", f"User-agent: *\nAllow: /\nSitemap: {SITE['url']}/sitemap.xml\n")
    if SITE["adsense_client"]:
        pub = SITE["adsense_client"].replace("ca-", "")
        write("ads.txt", f"google.com, {pub}, DIRECT, f08c47fec0942fa0\n")
    print(f"Built {len(designs)} designs + {len(PAGES)} pages into {OUT}")


PAGES = {
    "about": ("About HyggeMakers", "Who we are and what HyggeMakers is about.", f"""
<p>Hi, and welcome to {SITE['name']}! This is a small, cozy corner of the internet for anyone who loves making things by hand. We started with air-dry and polymer clay, and now share Japanese sashiko stitching too.</p>
<p>Every design on this site is picked because it is beginner friendly, affordable, and made with materials you can find at any craft store. For each design you will find a clear description, a full list of what you need, the details that matter most (like drying times for clay or thread and fabric tips for sashiko), and a link to a step-by-step tutorial.</p>
<p>You can find new ideas every week on our <a href="{SITE['pinterest']}" target="_blank" rel="noopener">Pinterest page</a>.</p>
<p>Have a question or an idea for a design? <a href="/contact/">Get in touch</a>.</p>"""),
    "contact": ("Contact", "Get in touch with HyggeMakers.", f"""
<p>We'd love to hear from you, whether it is a question about a design, a tutorial suggestion, or a collaboration idea.</p>
<p>Email: <a href="mailto:{SITE['contact_email']}">{SITE['contact_email']}</a></p>
<p>We usually reply within 2 to 3 business days.</p>"""),
    "privacy-policy": ("Privacy Policy", "How HyggeMakers collects and uses information.", f"""
<p><em>Last updated: {date.today().strftime('%B %-d, %Y')}</em></p>
<p>This Privacy Policy explains how {SITE['name']} ("we", "us") collects, uses, and protects information when you visit {SITE['url']}.</p>
<h2>Information we collect</h2>
<p>We do not ask you to create an account or share personal information to use this site. If you email us, we receive your email address and message and use them only to reply.</p>
<p>Like most websites, our hosting provider may automatically log basic technical information such as your IP address, browser type, and pages visited.</p>
<p>If you save a design in our sashiko pattern maker, it is stored only in your own browser. We do not receive it, and you can delete it there at any time.</p>
<h2>Cookies and advertising</h2>
<p>We use Google AdSense to show ads. Third-party vendors, including Google, use cookies to serve ads based on your prior visits to this website or other websites.</p>
<p>Google's use of advertising cookies enables it and its partners to serve ads to you based on your visit to this site and/or other sites on the Internet.</p>
<p>You may opt out of personalized advertising by visiting <a href="https://www.google.com/settings/ads" target="_blank" rel="noopener">Google Ads Settings</a>. You can also opt out of some third-party vendors' use of cookies for personalized advertising at <a href="https://www.aboutads.info/choices/" target="_blank" rel="noopener">www.aboutads.info</a>.</p>
<p>Learn more about <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener">how Google uses information from sites that use its services</a>.</p>
<h2>Analytics</h2>
<p>We may use privacy-friendly analytics to understand which pages are popular. This data is aggregated and does not identify you.</p>
<h2>External links</h2>
<p>Our pages link to tutorials and sites we do not control, such as YouTube and Pinterest. Their own privacy policies apply when you visit them.</p>
<h2>Children's privacy</h2>
<p>This site is not directed at children under 13, and we do not knowingly collect information from them.</p>
<h2>Your rights</h2>
<p>Depending on where you live (for example California or the EU), you may have the right to access or delete data about you. Contact us and we will help.</p>
<h2>Contact</h2>
<p>Questions about this policy: <a href="mailto:{SITE['contact_email']}">{SITE['contact_email']}</a>.</p>"""),
    "terms": ("Terms of Use", "Terms for using the HyggeMakers website.", f"""
<p>By using {SITE['name']}, you agree to these terms.</p>
<h2>Content</h2>
<p>The text and photos on this site belong to {SITE['name']} unless stated otherwise. You are welcome to share a link and one photo with credit, but please do not copy full posts.</p>
<h2>Safety</h2>
<p>Crafts involve tools, paint, and sometimes candles. Follow product safety labels, supervise children, and use your own judgment. Air-dry clay items are not food safe or waterproof.</p>
<h2>External links</h2>
<p>We link to tutorials made by others. We are not responsible for their content.</p>
<h2>Changes</h2>
<p>We may update these terms at any time. The latest version is always on this page.</p>"""),
}

if __name__ == "__main__":
    main()
