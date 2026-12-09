#!/usr/bin/env python3
"""SEO centralizzato per il sito statico di Emme Modeling.

Uso:
  python3 tools/seo.py build   # aggiorna <head> SEO, JSON-LD, immagini WebP/AVIF, sitemap.xml, robots.txt
  python3 tools/seo.py check   # controlla metadati, link interni, alt, JSON-LD (exit 1 se ci sono errori)

Tutta la configurazione sta in seo.json (radice del repository).
Il blocco tra <!-- SEO:START --> e <!-- SEO:END --> in ogni pagina è generato:
non modificarlo a mano, modificare seo.json.
Richiede Python 3.9+ e Pillow (pip install pillow) per immagini e dimensioni.
"""
import datetime
import hashlib
import html
import json
import os
import re
import subprocess
import sys
from html.parser import HTMLParser

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BOT_TAG = "[seo-bot]"
START = "<!-- SEO:START · generato da tools/seo.py: modificare seo.json, non questo blocco -->"
END = "<!-- SEO:END -->"
OPT_MANIFEST = os.path.join(ROOT, "img", ".opt.json")

try:
    from PIL import Image
except ImportError:  # pragma: no cover
    Image = None


# ---------------------------------------------------------------- utilità
def load_cfg():
    with open(os.path.join(ROOT, "seo.json"), encoding="utf-8") as f:
        return json.load(f)


def read(p):
    with open(os.path.join(ROOT, p), encoding="utf-8") as f:
        return f.read()


def write_if_changed(p, s):
    full = os.path.join(ROOT, p)
    old = None
    if os.path.exists(full):
        with open(full, encoding="utf-8") as f:
            old = f.read()
    if old != s:
        with open(full, "w", encoding="utf-8") as f:
            f.write(s)
        print("aggiornato:", p)
        return True
    return False


def esc(s):
    return html.escape(s or "", quote=True)


def text_of(fragment):
    s = re.sub(r"<[^>]+>", " ", fragment)
    return re.sub(r"\s+", " ", html.unescape(s)).strip()


def truncate(s, n=155):
    if len(s) <= n:
        return s
    cut = s[: n - 1].rsplit(" ", 1)[0].rstrip(",;:·-")
    return cut + "…"


def discover_pages(cfg):
    excl = tuple(cfg.get("exclude", []))
    pages = []
    for dirpath, dirnames, filenames in os.walk(ROOT):
        rel = os.path.relpath(dirpath, ROOT)
        rel = "" if rel == "." else rel.replace(os.sep, "/") + "/"
        dirnames[:] = sorted(d for d in dirnames if not d.startswith((".", "_")) and d not in ("node_modules",))
        for fn in sorted(filenames):
            if fn.endswith(".html"):
                p = rel + fn
                if not p.startswith(excl):
                    pages.append(p)
    return pages


def page_path(p, pc):
    if pc.get("path"):
        return pc["path"]
    if p == "index.html":
        return "/"
    if p.endswith("/index.html"):
        return "/" + p[: -len("index.html")]
    return "/" + p[: -len(".html")]  # GitHub Pages serve /pagina dal file pagina.html


def absu(cfg, u):
    if not u:
        return ""
    if re.match(r"^https?://", u):
        return u
    return cfg["site"]["base_url"].rstrip("/") + "/" + u.lstrip("/")


def img_size(rel):
    if Image is None:
        return None
    full = os.path.join(ROOT, rel.lstrip("/").split("?")[0])
    try:
        with Image.open(full) as im:
            return im.size
    except Exception:
        return None


def git_lastmod(p):
    try:
        out = subprocess.run(
            ["git", "log", "-1", "--format=%cs", "--invert-grep", "--grep", BOT_TAG, "--", p],
            cwd=ROOT, capture_output=True, text=True, check=True).stdout.strip()
        if out:
            return out
    except Exception:
        pass
    return datetime.date.today().isoformat()


# ---------------------------------------------------------------- parsing
class Scan(HTMLParser):
    """Raccoglie h1..h6, img, link e id della pagina."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.headings, self.imgs, self.links, self.ids = [], [], [], set()
        self.srcs = []
        self._h = None
        self._htext = ""
        self.in_main = False
        self.in_head = False
        self.title = ""
        self._t = False

    def handle_starttag(self, tag, a):
        a = dict(a)
        if a.get("id"):
            self.ids.add(a["id"])
        if tag == "main":
            self.in_main = True
        if tag == "head":
            self.in_head = True
        if tag == "title":
            self._t = True
        if re.fullmatch(r"h[1-6]", tag):
            self._h, self._htext = tag, ""
        if tag == "img":
            a["_main"] = self.in_main
            self.imgs.append(a)
            if self._h:
                self._htext += " " + (a.get("alt") or "")
        if tag == "a" and a.get("href"):
            self.links.append(a["href"])
        if tag in ("img", "source", "script", "link") and (a.get("src") or a.get("srcset") or a.get("href")):
            for k in ("src", "srcset", "href"):
                if a.get(k) and not (tag == "link" and a.get("rel") in ("canonical",)):
                    self.srcs.append(a[k].split(" ")[0])

    def handle_endtag(self, tag):
        if tag == "main":
            self.in_main = False
        if tag == "head":
            self.in_head = False
        if tag == "title":
            self._t = False
        if self._h and tag == self._h:
            self.headings.append((tag, re.sub(r"\s+", " ", self._htext).strip()))
            self._h = None

    def handle_data(self, d):
        if self._h:
            self._htext += d
        if self._t:
            self.title += d


def scan(src):
    s = Scan()
    s.feed(src)
    return s


def extract_projects(src, page_url):
    items = []
    for m in re.finditer(r'<article class="pr" id="([^"]+)">(.*?)</article>', src, re.S):
        aid, body = m.group(1), m.group(2)
        name = re.search(r"<h3>(.*?)</h3>", body, re.S)
        tag = re.search(r'<div class="t">(.*?)</div>', body, re.S)
        paras = [text_of(p) for p in re.findall(r"<p(?: [^>]*)?>(.*?)</p>", body, re.S)]
        paras = [p for p in paras if p and "illustrative" not in p]
        imgs = re.findall(r'<img [^>]*src="([^"]+)"', body)
        if not name:
            continue
        items.append({
            "id": aid,
            "name": text_of(name.group(1)),
            "keywords": text_of(tag.group(1)) if tag else "",
            "description": truncate(" ".join(paras), 300),
            "images": imgs,
            "url": page_url + "#" + aid,
        })
    return items


# ---------------------------------------------------------------- immagini
def load_manifest():
    try:
        with open(OPT_MANIFEST, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {}


def optimize_images(pages_src):
    """Crea varianti .webp/.avif per le immagini raster usate nelle pagine."""
    if Image is None:
        sys.exit("Pillow non installato: pip install pillow")
    man = load_manifest()
    used = set()
    for src in pages_src.values():
        for m in re.finditer(r"<img ([^>]*)>", src):
            attrs = m.group(1)
            if "data-noopt" in attrs:
                continue
            s = re.search(r'src="([^"]+)"', attrs)
            w = re.search(r'width="(\d+)"', attrs)
            if not s or (w and int(w.group(1)) <= 64):
                continue
            u = s.group(1).split("?")[0].lstrip("/")
            if re.search(r"\.(jpe?g|png)$", u, re.I) and not u.startswith("http"):
                used.add(u)
    changed = False
    for u in sorted(used):
        full = os.path.join(ROOT, u)
        if not os.path.exists(full):
            continue
        with open(full, "rb") as f:
            h = hashlib.sha1(f.read()).hexdigest()
        base = os.path.splitext(u)[0]
        entry = man.get(u)
        if entry and entry.get("sha1") == h and all(os.path.exists(os.path.join(ROOT, base + "." + e)) for e in entry.get("formats", [])):
            continue
        size0 = os.path.getsize(full)
        formats = []
        with Image.open(full) as im:
            im.load()
            alpha = im.mode in ("RGBA", "LA", "P")
            im2 = im.convert("RGBA" if alpha else "RGB")
            for ext, kw in (("avif", {"quality": 60, "speed": 4}), ("webp", {"quality": 82, "method": 6})):
                out = os.path.join(ROOT, base + "." + ext)
                im2.save(out, ext.upper(), **kw)
                if os.path.getsize(out) < size0 * 0.95:
                    formats.append(ext)
                else:
                    os.remove(out)
        man[u] = {"sha1": h, "formats": formats}
        changed = True
        print("immagine ottimizzata:", u, formats)
    for u in list(man):
        if u not in used:
            del man[u]
            changed = True
    if changed:
        with open(OPT_MANIFEST, "w", encoding="utf-8") as f:
            json.dump(man, f, indent=1, sort_keys=True)
            f.write("\n")
    return man


def wrap_pictures(src, man):
    # rimuove i <picture data-seo> generati in precedenza, poi li ricrea
    src = re.sub(r'<picture data-seo>(?:<source [^>]*>)*(<img [^>]*>)</picture>', r"\1", src)

    def rep(m):
        tag = m.group(0)
        s = re.search(r'src="([^"]+)"', tag)
        if not s:
            return tag
        raw = s.group(1)
        u = raw.split("?")[0]
        key = u.lstrip("/")
        e = man.get(key)
        if not e or not e.get("formats"):
            return tag
        q = raw[len(u):]
        base = os.path.splitext(u)[0]
        sources = "".join('<source type="image/%s" srcset="%s.%s%s">' % (f, base, f, q) for f in ("avif", "webp") if f in e["formats"])
        return "<picture data-seo>%s%s</picture>" % (sources, tag)

    return re.sub(r"<img [^>]*>", rep, src)


# ---------------------------------------------------------------- head SEO
OLD_TAGS = [
    r"<title>.*?</title>",
    r'<meta name="(?:description|robots|googlebot|google-site-verification|msvalidate\.01)"[^>]*>',
    r'<meta name="twitter:[^"]*"[^>]*>',
    r'<meta property="og:[^"]*"[^>]*>',
    r'<link rel="canonical"[^>]*>',
    r'<script type="application/ld\+json">.*?</script>',
]


def page_conf(cfg, p, src):
    pc = dict(cfg.get("pages", {}).get(p, {}))
    site = cfg["site"]
    head = src.split("</head>")[0]
    if not pc.get("title"):
        t = re.search(r"<title>(.*?)</title>", head, re.S)
        h1 = re.search(r"<h1[^>]*>(.*?)</h1>", src, re.S)
        pc["title"] = html.unescape(t.group(1)).strip() if t else (text_of(h1.group(1)) + site["title_separator"] + site["name"] if h1 else site["name"])
    if not pc.get("description"):
        d = re.search(r'<meta name="description" content="([^"]*)"', head)
        if d:
            pc["description"] = html.unescape(d.group(1))
        else:
            main = src.split("<main", 1)[-1]
            ps = [text_of(x) for x in re.findall(r"<p(?: [^>]*)?>(.*?)</p>", main, re.S)]
            pc["description"] = truncate(" ".join(x for x in ps if x)[:400]) if ps else site["name"]
    pc.setdefault("robots", "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1")
    pc.setdefault("image", site["default_image"])
    pc.setdefault("image_alt", site.get("default_image_alt", site["name"]))
    pc.setdefault("og_title", pc["title"])
    pc.setdefault("og_description", pc["description"])
    pc.setdefault("schema_type", "WebPage")
    pc["url"] = absu(cfg, page_path(p, pc))
    return pc


def indexable(pc):
    return "noindex" not in pc.get("robots", "") and pc.get("sitemap", True)


def jsonld(cfg, p, pc, src):
    site, org = cfg["site"], cfg["organization"]
    base = site["base_url"].rstrip("/")
    org_id, web_id = base + "/#organization", base + "/#website"
    addr = org.get("address", {})
    local = bool(addr.get("locality"))
    same = list(org.get("same_as", []))
    if org.get("google_business_url"):
        same.append(org["google_business_url"])
    logo = {"@type": "ImageObject", "url": absu(cfg, org["logo"])}
    sz = img_size(org["logo"])
    if sz:
        logo.update(width=sz[0], height=sz[1])
    o = {
        "@type": "ProfessionalService" if local else "Organization",
        "@id": org_id, "name": site["name"], "url": base + "/",
        "logo": logo, "image": absu(cfg, org.get("image") or site["default_image"]),
        "description": org.get("description"), "slogan": org.get("slogan"),
        "email": org.get("email"), "telephone": org.get("telephone"),
        "sameAs": same, "knowsAbout": org.get("knows_about"),
        "contactPoint": [{"@type": "ContactPoint", "contactType": "customer service",
                          "telephone": org.get("telephone"), "email": org.get("email"),
                          "availableLanguage": ["Italian"]}],
    }
    if org.get("legal_name"):
        o["legalName"] = org["legal_name"]
    if org.get("vat_id"):
        o["vatID"] = org["vat_id"]
    if org.get("area_served"):
        o["areaServed"] = org["area_served"]
    if local:
        o["address"] = {"@type": "PostalAddress", "streetAddress": addr.get("street") or None,
                        "postalCode": addr.get("postal_code") or None, "addressLocality": addr["locality"],
                        "addressRegion": addr.get("region") or None, "addressCountry": addr.get("country") or "IT"}
        if org.get("google_business_url"):
            o["hasMap"] = org["google_business_url"]
        if org.get("opening_hours"):
            o["openingHours"] = org["opening_hours"]
    graph = [o, {"@type": "WebSite", "@id": web_id, "url": base + "/", "name": site["name"],
                 "inLanguage": "it-IT", "publisher": {"@id": org_id}}]
    url = pc["url"]
    wp = {"@type": pc["schema_type"], "@id": url + "#webpage", "url": url, "name": pc["title"],
          "description": pc["description"], "inLanguage": "it-IT", "isPartOf": {"@id": web_id},
          "primaryImageOfPage": {"@type": "ImageObject", "url": absu(cfg, pc["image"])}}
    if pc.get("home"):
        wp["about"] = {"@id": org_id}
        for i, s in enumerate(org.get("services", []), 1):
            sv = {"@type": "Service", "@id": base + "/#servizio-%d" % i, "name": s["name"],
                  "serviceType": s["name"], "description": s.get("description"), "provider": {"@id": org_id}}
            if org.get("area_served"):
                sv["areaServed"] = org["area_served"]
            graph.append(sv)
    else:
        wp["publisher"] = {"@id": org_id}
    if pc.get("breadcrumb"):
        wp["breadcrumb"] = {"@id": url + "#breadcrumb"}
        graph.append({"@type": "BreadcrumbList", "@id": url + "#breadcrumb", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Home", "item": base + "/"},
            {"@type": "ListItem", "position": 2, "name": pc["breadcrumb"], "item": url}]})
    if pc.get("projects_selector"):
        projects = extract_projects(src, url)
        if projects:
            wp["mainEntity"] = {"@id": url + "#progetti"}
            graph.append({"@type": "ItemList", "@id": url + "#progetti", "name": "Progetti",
                          "numberOfItems": len(projects), "itemListElement": [
                {"@type": "ListItem", "position": i, "item": {
                    "@type": "CreativeWork", "@id": pr["url"], "url": pr["url"], "name": pr["name"],
                    "description": pr["description"], "keywords": pr["keywords"] or None,
                    "image": [absu(cfg, x.split("?")[0]) for x in pr["images"]],
                    "creator": {"@id": org_id}, "inLanguage": "it-IT"}}
                for i, pr in enumerate(projects, 1)]})
    graph.insert(2, wp)

    def clean(x):
        if isinstance(x, dict):
            return {k: clean(v) for k, v in x.items() if v not in (None, "", [], {})}
        if isinstance(x, list):
            return [clean(v) for v in x]
        return x

    data = clean({"@context": "https://schema.org", "@graph": graph})
    return json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")


def head_block(cfg, p, pc, src):
    site, ver = cfg["site"], cfg.get("verification", {})
    img = absu(cfg, pc["image"])
    L = [START, "<title>%s</title>" % esc(pc["title"]),
         '<meta name="description" content="%s">' % esc(pc["description"]),
         '<meta name="robots" content="%s">' % esc(pc["robots"])]
    if pc.get("canonical", True):
        L.append('<link rel="canonical" href="%s">' % esc(pc["canonical"] if isinstance(pc.get("canonical"), str) else pc["url"]))
    if ver.get("google"):
        L.append('<meta name="google-site-verification" content="%s">' % esc(ver["google"]))
    if ver.get("bing"):
        L.append('<meta name="msvalidate.01" content="%s">' % esc(ver["bing"]))
    L += ['<meta property="og:type" content="website">',
          '<meta property="og:locale" content="%s">' % esc(site["locale"]),
          '<meta property="og:site_name" content="%s">' % esc(site["name"]),
          '<meta property="og:title" content="%s">' % esc(pc["og_title"]),
          '<meta property="og:description" content="%s">' % esc(pc["og_description"])]
    if pc.get("canonical", True):
        L.append('<meta property="og:url" content="%s">' % esc(pc["url"]))
    L.append('<meta property="og:image" content="%s">' % esc(img))
    sz = img_size(pc["image"])
    if sz:
        L.append('<meta property="og:image:width" content="%d">' % sz[0])
        L.append('<meta property="og:image:height" content="%d">' % sz[1])
    L.append('<meta property="og:image:alt" content="%s">' % esc(pc["image_alt"]))
    L += ['<meta name="twitter:card" content="summary_large_image">',
          '<meta name="twitter:title" content="%s">' % esc(pc["og_title"]),
          '<meta name="twitter:description" content="%s">' % esc(pc["og_description"]),
          '<meta name="twitter:image" content="%s">' % esc(img),
          '<meta name="twitter:image:alt" content="%s">' % esc(pc["image_alt"])]
    if site.get("twitter_site"):
        L.append('<meta name="twitter:site" content="%s">' % esc(site["twitter_site"]))
    if indexable(pc):
        L.append('<script type="application/ld+json">%s</script>' % jsonld(cfg, p, pc, src))
    L.append(END)
    return "\n".join(L)


def apply_head(cfg, p, src):
    pc = page_conf(cfg, p, src)
    head, rest = src.split("</head>", 1)
    if START in head:
        head = re.sub(re.escape(START) + r".*?" + re.escape(END) + r"\n?", "", head, flags=re.S)
    for pat in OLD_TAGS:
        head = re.sub(pat + r"\n?", "", head, flags=re.S)
    block = head_block(cfg, p, pc, src)
    m = re.search(r'<meta name="viewport"[^>]*>\n?', head)
    pos = m.end() if m else head.index(">", head.index("<head")) + 1
    if not head[pos - 1:pos] == "\n":
        block = "\n" + block
    head = head[:pos] + block + "\n" + head[pos:]
    return head + "</head>" + rest, pc


# ---------------------------------------------------------------- mappa del sito (HTML)
MAP_START = "<!-- MAPPA:START · generata da tools/seo.py -->"
MAP_END = "<!-- MAPPA:END -->"


def page_label(pc, src):
    if pc.get("label"):
        return pc["label"]
    h1 = re.search(r"<h1[^>]*>(.*?)</h1>", src, re.S)
    return text_of(h1.group(1)) if h1 else pc["title"]


def page_sections(src, href):
    """Sezioni con id e titolo H2 dentro <main> (escluse quelle già rappresentate altrove)."""
    main = src.split("<main", 1)[-1]
    out = []
    for m in re.finditer(r'<section id="([^"]+)"[^>]*>\s*<div class="w">\s*<h2>(.*?)</h2>', main, re.S):
        out.append((href + "#" + m.group(1), text_of(m.group(2))))
    return out


def label_for_url(u):
    known = {"instagram.com": "Instagram", "facebook.com": "Facebook", "tiktok.com": "TikTok", "t.me": "Telegram",
             "makerworld.com": "MakerWorld", "cults3d.com": "Cults", "wa.me": "WhatsApp"}
    for k, v in known.items():
        if k in u:
            return v
    return re.sub(r"^https?://(www\.)?", "", u).split("/")[0]


def build_html_map(cfg, confs, srcs, self_page):
    org = cfg["organization"]
    pages = [p for p in confs if indexable(confs[p]) and p != self_page]
    pages.sort(key=lambda p: (confs[p]["url"] != absu(cfg, "/"), confs[p]["url"]))
    L = [MAP_START, '<h2>Pagine del sito</h2>', '<div class="smap">']
    for p in pages:
        pc, src = confs[p], srcs[p]
        href = page_path(p, pc)
        L.append('<div class="smc"><h3><a href="%s">%s</a></h3><p>%s</p>' % (esc(href), esc(page_label(pc, src)), esc(pc["description"])))
        items = []
        if pc.get("projects_selector"):
            for pr in extract_projects(src, href):
                items.append('<li><a href="%s">%s</a>%s</li>' % (esc(pr["url"]), esc(pr["name"]),
                             ' <span class="smt">%s</span>' % esc(pr["keywords"]) if pr["keywords"] else ""))
        else:
            for u, t in page_sections(src, href if href != "/" else "/"):
                items.append('<li><a href="%s">%s</a></li>' % (esc(u), esc(t)))
        if items:
            L.append('<ul>%s</ul>' % "".join(items))
        L.append('</div>')
    L.append('</div>')
    if org.get("services"):
        L.append('<h2>Servizi</h2>')
        L.append('<ul class="smap-list">%s</ul>' % "".join(
            '<li><a href="/#servizi">%s</a><span>%s</span></li>' % (esc(sv["name"]), esc(sv.get("description", ""))) for sv in org["services"]))
    L.append('<h2>Contatti e profili</h2>')
    links = []
    if org.get("telephone"):
        links.append(('https://wa.me/%s' % re.sub(r"\D", "", org["telephone"]), "WhatsApp"))
    if org.get("email"):
        links.append(("mailto:" + org["email"], "Email"))
    links += [(u, label_for_url(u)) for u in org.get("same_as", [])]
    if org.get("google_business_url"):
        links.append((org["google_business_url"], "Google Business"))
    L.append('<ul class="smap-ext">%s</ul>' % "".join(
        '<li><a href="%s"%s>%s</a></li>' % (esc(u), "" if u.startswith("mailto:") else ' target="_blank" rel="noopener"', esc(t)) for u, t in links))
    L.append(MAP_END)
    return "\n".join(L)


def apply_html_map(cfg, confs, srcs):
    for p, pc in confs.items():
        if pc.get("html_sitemap") and MAP_START in srcs[p]:
            block = build_html_map(cfg, confs, srcs, p)
            srcs[p] = re.sub(re.escape(MAP_START) + r".*?" + re.escape(MAP_END), lambda m: block, srcs[p], flags=re.S)


# ---------------------------------------------------------------- sitemap / robots
def build_sitemap(cfg, confs, srcs):
    out = ['<?xml version="1.0" encoding="UTF-8"?>',
           '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">']
    for p in sorted(confs, key=lambda x: (confs[x]["url"] != absu(cfg, "/"), x)):
        pc = confs[p]
        if not indexable(pc):
            continue
        out.append("  <url>")
        out.append("    <loc>%s</loc>" % esc(pc["url"]))
        out.append("    <lastmod>%s</lastmod>" % git_lastmod(p))
        seen = []
        for a in scan(srcs[p]).imgs:
            s = (a.get("src") or "").split("?")[0]
            if a["_main"] and re.search(r"\.(jpe?g|png|webp|avif)$", s, re.I) and s not in seen and int(a.get("width") or 999) > 64:
                seen.append(s)
        for s in seen:
            out.append("    <image:image><image:loc>%s</image:loc></image:image>" % esc(absu(cfg, s)))
        out.append("  </url>")
    out.append("</urlset>")
    return "\n".join(out) + "\n"


def build_robots(cfg):
    base = cfg["site"]["base_url"].rstrip("/")
    return ("# Generato da tools/seo.py (configurazione in seo.json)\n"
            "User-agent: *\nAllow: /\n\nSitemap: %s/sitemap.xml\n" % base)


# ---------------------------------------------------------------- comandi
def cmd_build():
    cfg = load_cfg()
    pages = discover_pages(cfg)
    srcs = {p: read(p) for p in pages}
    man = optimize_images(srcs)
    confs = {}
    for p in pages:
        srcs[p] = wrap_pictures(srcs[p], man)
        confs[p] = page_conf(cfg, p, srcs[p])
    apply_html_map(cfg, confs, srcs)
    for p in pages:
        s, pc = apply_head(cfg, p, srcs[p])
        srcs[p], confs[p] = s, pc
        write_if_changed(p, s)
    write_if_changed("sitemap.xml", build_sitemap(cfg, confs, srcs))
    write_if_changed("robots.txt", build_robots(cfg))


def cmd_check():
    cfg = load_cfg()
    pages = discover_pages(cfg)
    errors, warns, rows = [], [], []
    titles, descs = {}, {}
    ids = {}
    scans = {}
    for p in pages:
        src = read(p)
        sc = scan(src)
        scans[p] = sc
        ids[p] = sc.ids
        head = src.split("</head>")[0]
        t = re.search(r"<title>(.*?)</title>", head, re.S)
        d = re.search(r'<meta name="description" content="([^"]*)"', head)
        r = re.search(r'<meta name="robots" content="([^"]*)"', head)
        c = re.search(r'<link rel="canonical" href="([^"]*)"', head)
        t = html.unescape(t.group(1)) if t else ""
        d = html.unescape(d.group(1)) if d else ""
        robots = r.group(1) if r else "(assente)"
        noindex = "noindex" in robots
        if not t:
            errors.append("%s: manca <title>" % p)
        if not d:
            errors.append("%s: manca meta description" % p)
        if not noindex:
            if not c:
                errors.append("%s: manca canonical" % p)
            if t and not 30 <= len(t) <= 65:
                warns.append("%s: title di %d caratteri (consigliati 30-65)" % (p, len(t)))
            if d and not 70 <= len(d) <= 160:
                warns.append("%s: description di %d caratteri (consigliati 70-160)" % (p, len(d)))
            titles.setdefault(t, []).append(p)
            descs.setdefault(d, []).append(p)
            if START not in head:
                warns.append("%s: blocco SEO non generato (eseguire build)" % p)
        h1 = [h for h in sc.headings if h[0] == "h1"]
        if len(h1) != 1:
            errors.append("%s: %d tag H1 (deve essercene 1)" % (p, len(h1)))
        lv = 0
        for h in sc.headings:
            n = int(h[0][1])
            if lv and n > lv + 1:
                warns.append("%s: salto di livello titoli %s → %s (\"%s\")" % (p, "h%d" % lv, h[0], h[1][:40]))
            lv = n
        for a in sc.imgs:
            if a.get("alt") is None:
                errors.append("%s: immagine senza alt: %s" % (p, a.get("src")))
            if not (a.get("width") and a.get("height")):
                warns.append("%s: immagine senza width/height (rischio CLS): %s" % (p, a.get("src")))
        for m in re.finditer(r'<script type="application/ld\+json">(.*?)</script>', src, re.S):
            try:
                json.loads(m.group(1))
            except ValueError as e:
                errors.append("%s: JSON-LD non valido: %s" % (p, e))
        rows.append((p, t, len(t), len(d), robots.split(",")[0]))
    for k, v in titles.items():
        if len(v) > 1:
            errors.append("title duplicato in %s: %s" % (", ".join(v), k))
    for k, v in descs.items():
        if len(v) > 1:
            errors.append("description duplicata in %s" % ", ".join(v))
    # link interni e risorse
    for p, sc in scans.items():
        d = os.path.dirname(p)
        for h in sc.links + sc.srcs:
            if re.match(r"^(https?:|mailto:|tel:|data:|javascript:|//)", h):
                continue
            path, _, frag = h.partition("#")
            path = path.split("?")[0]
            if path.startswith("/"):
                target = path.lstrip("/")
            elif path:
                target = os.path.normpath(os.path.join(d, path)).replace(os.sep, "/")
            else:
                target = p
            if target == "" or target.endswith("/"):
                target += "index.html"
            if path and h in sc.links and path.endswith(".html"):
                errors.append("%s: link interno con .html (usare l'URL pulito): %s" % (p, h))
            if not os.path.exists(os.path.join(ROOT, target)) and os.path.exists(os.path.join(ROOT, target + ".html")):
                target += ".html"
            if not os.path.exists(os.path.join(ROOT, target)):
                errors.append("%s: link/risorsa non trovata: %s" % (p, h))
            elif frag and target in ids and frag not in ids[target]:
                errors.append("%s: ancora inesistente: %s" % (p, h))
    # sitemap
    try:
        sm = read("sitemap.xml")
        import xml.dom.minidom
        xml.dom.minidom.parseString(sm.encode())
        locs = re.findall(r"<loc>(.*?)</loc>", sm)
        if len(locs) != len(set(locs)):
            errors.append("sitemap.xml: URL duplicati")
    except Exception as e:
        errors.append("sitemap.xml non valida: %s" % e)
    if "Sitemap:" not in read("robots.txt"):
        errors.append("robots.txt: manca la riga Sitemap")

    rep = ["## Controllo SEO", "", "| Pagina | Title | Car. title | Car. descr. | Robots |", "|---|---|---|---|---|"]
    rep += ["| %s | %s | %d | %d | %s |" % r for r in rows]
    rep += ["", "**Errori: %d** · Avvisi: %d" % (len(errors), len(warns)), ""]
    rep += ["- ❌ " + e for e in errors] + ["- ⚠️ " + w for w in warns]
    out = "\n".join(rep)
    print(out)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
            f.write(out + "\n")
    return 1 if errors else 0


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "build"
    if cmd == "build":
        cmd_build()
    elif cmd == "check":
        sys.exit(cmd_check())
    else:
        sys.exit(__doc__)
