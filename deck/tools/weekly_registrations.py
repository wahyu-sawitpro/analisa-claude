"""Weekly farmer-registration refresh for SawitPRO Deck (run every Tuesday).

Reads `Farmer register for weekly farmer.csv` from the remote branch where it was last uploaded (origin/main, or the
branch GitHub's upload page committed it to; --ref <remote branch> forces one) and:
  1. checks the file covers the whole of last week (Monday-Sunday before today, WIB);
  2. writes the hashed sample to deck/src/sample-data.json and rebuilds deck/index.html (committed);
  3. writes the real rows to <out_dir>/real-sample.json and builds <out_dir>/index.html (published privately, never committed);
  4. prints a JSON summary of last week vs the week before (the reference numbers the deck must match).

Usage: python3 deck/tools/weekly_registrations.py <out_dir> [--today YYYY-MM-DD] [--ref origin/<branch>] [--csv <local export>]
Exit code 0 = fresh, 2 = file missing, 3 = file does not cover last week yet (nothing rebuilt).
"""
import csv, datetime as dt, hashlib, io, json, os, pathlib, re, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
CSV = "Farmer register for weekly farmer.csv"
TARGET = "Target for weekly farmer.csv"  # the only other input: total farmers, the 52-week target and the weekly need
WIB = dt.timezone(dt.timedelta(hours=7))


def git(*a):
    return subprocess.run(["git", "-C", str(ROOT), *a], capture_output=True, text=True)


def num(v):
    try:
        return float(str(v).replace(",", ""))
    except ValueError:
        return 0.0


def main():
    out = pathlib.Path(sys.argv[1]).resolve(); out.mkdir(parents=True, exist_ok=True)
    today = dt.date.fromisoformat(sys.argv[sys.argv.index("--today") + 1]) if "--today" in sys.argv else dt.datetime.now(WIB).date()
    git("fetch", "-q", "origin", "main")
    git("fetch", "-q", "origin")
    if "--ref" in sys.argv: ref = sys.argv[sys.argv.index("--ref") + 1]
    else:  # the newest upload of the file on any remote branch
        refs = [b.strip() for b in git("branch", "-r", "--format=%(refname:short)").stdout.split() if b.strip() and not b.endswith("/HEAD")]
        dated = [(git("log", "-1", "--format=%ct", b, "--", CSV).stdout.strip(), b) for b in refs]
        dated = [(int(t), b) for t, b in dated if t]
        ref = max(dated)[1] if dated else "origin/main"
    r = git("show", f"{ref}:{CSV}")
    if "--csv" in sys.argv:  # a local export the user sent in chat, newer than the one in the repo
        path = pathlib.Path(sys.argv[sys.argv.index("--csv") + 1])
        r = subprocess.CompletedProcess([], 0, path.read_text(encoding="utf-8-sig"), ""); ref = f"local file {path.name}"
    misnamed = None
    if "--csv" not in sys.argv:  # the register export uploaded under the target file's name: use it when its data is newer
        t = git("show", f"origin/main:{TARGET}")
        if not t.returncode and t.stdout.lstrip("\ufeff").startswith("minggu_register"):
            def last_join(txt):
                rr = list(csv.reader(io.StringIO(txt.lstrip("\ufeff"))))
                j = rr[0].index("join_date_farmer")
                ds = [dt.datetime.strptime(x[j].split(",")[0].strip(), "%d/%m/%Y") for x in rr[1:] if len(x) > j and x[j].strip()]
                return max(ds) if ds else dt.datetime.min
            misnamed = "origin/main"
            ct = lambda f: int(git("log", "-1", "--format=%ct", "origin/main", "--", f).stdout.strip() or 0)
            if r.returncode or last_join(t.stdout) > last_join(r.stdout) or (last_join(t.stdout) == last_join(r.stdout) and ct(TARGET) > ct(CSV)):
                r = t; ref = f"origin/main ({TARGET}, a farmer register export uploaded under the target file's name)"
    if r.returncode:
        print(json.dumps({"status": "missing", "file": CSV})); return 2
    commit = ref + ("" if ref.startswith("local file") else " " + git("log", "-1", "--format=%h %ci", ref.split(" ")[0], "--", TARGET if TARGET in ref else CSV).stdout.strip())
    rows = list(csv.reader(io.StringIO(r.stdout.lstrip("﻿"))))
    H, body = rows[0], [x + [""] * (len(rows[0]) - len(x)) for x in rows[1:] if any(v.strip() for v in x)]
    I = {k: i for i, k in enumerate(H)}

    # last week = the Monday-Sunday before today's week
    last_mon = today - dt.timedelta(days=today.weekday() + 7)
    prev_mon = last_mon - dt.timedelta(days=7)
    wk = lambda x: dt.datetime.strptime(x[I["minggu_register"]], "%d/%m/%Y").date()
    def joined(x):  # "10/11/2026, 19:05" or, in newer exports, "10/11/2026"
        v = x[I["join_date_farmer"]].strip()
        return dt.datetime.strptime(v, "%d/%m/%Y, %H:%M" if "," in v else "%d/%m/%Y")
    data_to = max(joined(x) for x in body)
    fresh = data_to.date() >= last_mon + dt.timedelta(days=6)
    info = {"file_commit": commit, "rows": len(body), "data_to": data_to.strftime("%Y-%m-%d %H:%M"),
            "last_week": f"{last_mon:%d %b} - {last_mon + dt.timedelta(days=6):%d %b %Y}", "fresh": fresh}
    if not fresh:
        info["status"] = "stale"; print(json.dumps(info, indent=1)); return 3

    # social media posts: take deck/src/organic-content.json from origin/main when it was updated there
    oc = git("show", "origin/main:deck/src/organic-content.json")
    if not oc.returncode:
        try:  # tolerate a trailing comma left by a hand edit on GitHub
            fixed = re.sub(r"}(\s*\n\s*){", r"},\1{", oc.stdout)  # a missing comma between two lines
            posts = json.loads(re.sub(r",\s*([\]}])", r"\1", fixed))
            if fixed != oc.stdout: info["organic_content_note"] = "origin/main copy had a missing comma between posts; read with the comma added"
            (ROOT / "deck/src/organic-content.json").write_text("[\n" + ",\n".join("  " + json.dumps(x, ensure_ascii=False) for x in posts) + "\n]\n")
        except ValueError:
            info["organic_content"] = "origin/main copy is not valid JSON; kept the local file"

    # hashed sample (committed) and real sample (private build only)
    h = lambda s, n=5: hashlib.sha1(s.encode()).hexdigest()[:n]
    real, hashed = [], []
    for x in body:
        real.append({k: (x[i] or None) for i, k in enumerate(H)})
        y = list(x)
        if y[I["farmer_name"]]: y[I["farmer_name"]] = "Farmer " + h(y[I["farmer_name"]] + y[I["farmer_id"]])
        for c in ("farmer_phone", "duta_phone"):
            if c in I and y[I[c]]: y[I[c]] = "P" + h(y[I[c]], 8)
        if "farmer_email" in I and y[I["farmer_email"]]: y[I["farmer_email"]] = "user" + h(y[I["farmer_email"]], 6) + "@example.com"
        if "farm_name" in I and y[I["farm_name"]] not in ("", "[]"):
            y[I["farm_name"]] = "[" + ", ".join(f"Farm {k + 1}" for k in range(y[I["farm_name"]].count(",") + 1)) + "]"
        if "referral_utm" in I: y[I["referral_utm"]] = y[I["referral_utm"]][:40]
        hashed.append({k: (y[i] or None) for i, k in enumerate(H)})
    # the target file (aggregate numbers only): added as a second source when present
    tg = git("show", f"origin/main:{TARGET}")
    if not tg.returncode and not tg.stdout.lstrip("\ufeff").startswith("total_farmer"):
        # the target file was overwritten (e.g. by a register export): use its last version that holds the target
        for c in git("log", "--format=%h", "origin/main", "--", TARGET).stdout.split():
            t = git("show", f"{c}:{TARGET}")
            if not t.returncode and t.stdout.lstrip("\ufeff").startswith("total_farmer"):
                tg = t; info["target_note"] = f"{TARGET} on main is not a target file; used its version from commit {c}"; break
    extra = []
    if not tg.returncode:
        lr = list(csv.reader(io.StringIO(tg.stdout.lstrip("\ufeff"))))
        if len(lr) > 1:
            extra = [{"name": TARGET, "sheet": None, "headers": lr[0], "rows": [{k: (v or None) for k, v in zip(lr[0], lr[1])}]}]
            info["target"] = dict(zip(lr[0], lr[1]))
    src = lambda rows_: {"sources": [{"name": CSV, "sheet": None, "headers": H, "rows": rows_}] + extra}
    (ROOT / "deck/src/sample-data.json").write_text(json.dumps(src(hashed), ensure_ascii=False))
    (out / "real-sample.json").write_text(json.dumps(src(real), ensure_ascii=False))
    subprocess.run([sys.executable, str(ROOT / "deck/build.py")], check=True, stdout=subprocess.DEVNULL)
    subprocess.run([sys.executable, str(ROOT / "deck/build.py")], check=True, stdout=subprocess.DEVNULL,
                   env={**os.environ, "SAMPLE": str(out / "real-sample.json"), "OUT": str(out / "index.html"), "DECK_MODE": "registrations"})

    # reference numbers for last week vs the week before
    def stat(mon):
        w = [x for x in body if wk(x) == mon]
        role = lambda x: "Estate owner" if "ESTATE_OWNER" in x[I["user_role"]].upper() else "Farmer"
        cnt = lambda f: dict(sorted(((k, sum(1 for x in w if f(x) == k)) for k in {f(x) for x in w}), key=lambda kv: -kv[1]))
        prov = lambda x: (x[I["province"]].strip("[]").split(",")[0].strip() or "(no farm yet)")
        big = [x for x in w if num(x[I["total_area_hectare"]]) > 100]
        return {"total": len(w), "role": cnt(role), "duta": cnt(lambda x: x[I["akuisisi_type"]]), "utm_source": cnt(lambda x: x[I["utm_source"]]),
                "province": dict(list(cnt(prov).items())[:10]), "with_farm": sum(1 for x in w if num(x[I["jumlah_farm"]]) > 0),
                "above_100ha": len(big), "above_100ha_total_ha": round(sum(num(x[I["total_area_hectare"]]) for x in big)),
                "ordered": sum(1 for x in w if any(c in I and x[I[c]] for c in ("last_sale_order_date", "last_benih_order_date", "last_toling_order_date", "last_masker_order_date"))),
                "no_phone": sum(1 for x in w if not x[I["farmer_phone"]]),
                "same_day_sales": {ch: {"farmers": len(u), "buyers": sum(1 for x in u if num(x[I["total_sales_register_date"]]) > 0),
                                        "sales": round(sum(num(x[I["total_sales_register_date"]]) for x in u))}
                                   for ch, u in (("Toko Keliling", [x for x in w if x[I["utm_source"]].lower() in ("toko keliling", "toling")]),
                                                 ("Duta", [x for x in w if x[I["akuisisi_type"]] == "Under Duta" or x[I["utm_source"]] == "Duta"]),
                                                 ("Purchase Masker", [x for x in w if "masker" in x[I["utm_source"]].lower()]))}
                if "total_sales_register_date" in I else None,
                "bought_h7": {"users": sum(1 for x in w if num(x[I["total_sales_h7"]]) > 0),
                              "sales": round(sum(num(x[I["total_sales_h7"]]) for x in w)),
                              "topaz": round(sum(num(x[I["total_sales_benih_h7"]]) for x in w)) if "total_sales_benih_h7" in I else None,
                              "by_source": cnt(lambda x: x[I["utm_source"]] if num(x[I["total_sales_h7"]]) > 0 else None)}
                if "total_sales_h7" in I else None,
                "per_day": {str(d): sum(1 for x in w if joined(x).date() == d) for d in (mon + dt.timedelta(days=k) for k in range(7))}}
    info.update(status="ok", last=stat(last_mon), before=stat(prev_mon), private_html=str(out / "index.html"))
    print(json.dumps(info, indent=1, ensure_ascii=False)); return 0


if __name__ == "__main__":
    sys.exit(main())
