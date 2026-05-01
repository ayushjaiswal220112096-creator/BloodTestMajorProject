#!/usr/bin/env python3


import sys, json, re, cv2, pytesseract, os


RE_NUM = re.compile(r"[<>]?\s*\d{1,6}(?:[,\d]{0,6})?(?:[.,]\d+)?\s*%?")

# Field specs: (type, min, max, unit_hint)
FIELD_SPECS = {
    "Haemoglobin": ("small_float", 6.0, 20.0, "g/dL"),
    "RBC": ("small_float", 2.5, 8.5, "Million/cu.mm"),
    "MCV": ("small_float", 50.0, 150.0, "fL"),
    "MCH": ("small_float", 15.0, 40.0, "pg"),
    "MCHC": ("small_float", 20.0, 40.0, "g/dL"),
    "RDW": ("small_float", 10.0, 30.0, "%"),
    "TLC": ("abs_int", 1000, 30000, "cells/cu.mm"),
    "Neutrophils": ("percent", 0.0, 100.0, "%"),
    "Lymphocytes": ("percent", 0.0, 100.0, "%"),
    "Eosinophils": ("percent", 0.0, 100.0, "%"),
    "Monocytes": ("percent", 0.0, 100.0, "%"),
    "Basophils": ("percent", 0.0, 100.0, "%"),
    "Platelet Count": ("abs_int", 20000, 2000000, "cells/cu.mm"),
}

FIELD_VARIANTS = {
    "Haemoglobin": ["haemoglobin","hemoglobin","hb"],
    "RBC": ["rbc count","rbc","rbccount","rbcconnt"],
    "MCV": ["mcv"],
    "MCH": ["mch"],
    "MCHC": ["mchc"],
    "RDW": ["rdw","r.d.w"],
    "TLC": ["total leucocyte","total leukocyte","tlc","total leucocyte count"],
    "Neutrophils": ["neutrophils","neutro"],
    "Lymphocytes": ["lymphocytes","lympho"],
    "Eosinophils": ["eosinophils","eosino","eos"],
    "Monocytes": ["monocytes","mono"],
    "Basophils": ["basophils","baso"],
    "Platelet Count": ["platelet count","platelet","platelets","plt","plateletcount"]
}

def preprocess(img_path, resize_max=2000, upsample_small=True):
    img = cv2.imread(img_path)
    if img is None:
        raise FileNotFoundError(img_path)
    h,w = img.shape[:2]
    # upscale small images a bit (helps OCR)
    if upsample_small and max(h,w) < 1200:
        img = cv2.resize(img, (int(w*1.6), int(h*1.6)), interpolation=cv2.INTER_CUBIC)
    # limit very large images
    if max(img.shape[:2]) > resize_max:
        scale = resize_max / float(max(img.shape[:2]))
        img = cv2.resize(img, (int(img.shape[1]*scale), int(img.shape[0]*scale)), interpolation=cv2.INTER_AREA)
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    clahe = cv2.createCLAHE(clipLimit=3.0, tileGridSize=(8,8))
    g = clahe.apply(gray)
    blur = cv2.GaussianBlur(g, (3,3), 0)
    sharp = cv2.addWeighted(g, 1.4, blur, -0.4, 0)
    return sharp

def ocr_text(img):
    cfg = "--psm 6 -c preserve_interword_spaces=1"
    return pytesseract.image_to_string(img, config=cfg, lang='eng')

def normalize_token(tok: str):
    if not tok:
        return tok
    t = tok.strip()
    t = t.replace(",", "")           # remove thousands separators
    t = t.replace(" ", "")
    t = t.replace("O", "0").replace("o", "0")  # common OCR substitutions (simple)
    t = t.replace("I", "1").replace("l", "1")
    t = t.replace("S", "5").replace("s", "5")
    t = t.replace("B", "8")
    t = t.replace(",", ".")         # fallback if decimals were commas
    return t

def parse_number_for_field(field, raw_token):
    """
    Try to convert raw_token string to a numeric value using heuristics:
      - strip non-digit except . - %
      - if percent, keep %
      - if numeric out of spec range, try shifting decimal left (x/10, /100)
      - return (normalized_value (float or int) or None, fix_reason)
    """
    spec = FIELD_SPECS.get(field)
    tok = raw_token or ""
    tok0 = tok.strip()
    is_percent = "%" in tok0
    cleaned = re.sub(r"[^\d\.\-<>%]", "", tok0)
    # remove leading < or >
    cleaned = cleaned.lstrip("<>").strip()
    if cleaned == "":
        return None, "no_digits"

    # try direct float
    try:
        if is_percent:
            val = float(cleaned.replace("%",""))
        else:
            val = float(cleaned)
    except:
        # try basic normalization then parse
        try:
            val = float(normalize_token(cleaned))
        except:
            return None, "parse_failed"

    # quick integerize if looks like integer
    if spec is None:
        return val, None

    ftype, mn, mx, unit = spec
    # if value already plausible, return
    if mn <= val <= mx:
        return val, None

    # common OCR fused-digit mistakes:
    # - 169 -> maybe 16.9 (hemoglobin)
    # - 883 -> maybe 8.83 (RBC million)
    # try shifting decimal places up to 3 places
    for div in (10.0, 100.0, 1000.0):
        v2 = val / div
        if mn <= v2 <= mx:
            return v2, f"divided_by_{int(div)}"
    # if integer has extra zeros e.g., 293000 (platelet) should be ok; handle platelets specially
    if field == "Platelet Count":
        # if number huge and within platelet range, return integer
        if mn <= val <= mx:
            return int(val), None
        # sometimes OCR dropped last zero (2930 -> should be 293000)
        # if val < mn but val*100 <= mx try multiplying
        for mul in (10, 100, 1000):
            v2 = val * mul
            if mn <= v2 <= mx:
                return int(round(v2)), f"multiplied_by_{mul}"
    # else give up: return raw numeric but mark out_of_range
    return val, "out_of_range"

def normalize_and_extract(lines):
    norm_lines = [re.sub(r"[^a-z0-9%\.\/\-\s]","", l.lower()) for l in lines]
    parsed = {}
    for field, variants in FIELD_VARIANTS.items():
        parsed[field] = {"raw":"", "value":"", "normalized": None, "unit": FIELD_SPECS.get(field,[None,None,None,""])[3], "fix_reason": None, "line": ""}
        found = False
        for i, nl in enumerate(norm_lines):
            for v in variants:
                vclean = v.replace(" ","")
                if vclean in nl.replace(" ", ""):
                    raw_line = lines[i]
                    match = RE_NUM.search(raw_line)
                    if not match:
                        # try next 2 lines if many reports put value on following line
                        for j in range(i+1, min(i+3, len(lines))):
                            m2 = RE_NUM.search(lines[j])
                            if m2:
                                match = m2
                                raw_line = lines[j]
                                break
                    if match:
                        tok = match.group(0).strip()
                        parsed[field]["raw"] = tok
                        parsed[field]["value"] = tok
                        parsed[field]["line"] = raw_line
                        val, reason = parse_number_for_field(field, tok)
                        parsed[field]["normalized"] = val
                        parsed[field]["fix_reason"] = reason
                    found = True
                    break
            if found: break
    return parsed

def main():
    if len(sys.argv) < 2:
        print(json.dumps({"error":"no_input"}))
        return
    img_path = sys.argv[1]
    if not os.path.exists(img_path):
        print(json.dumps({"error":"file_not_found", "path": img_path}))
        return

    try:
        img = preprocess(img_path)
    except Exception as e:
        print(json.dumps({"error":"preprocess_failed","message":str(e)}))
        return

    try:
        text = ocr_text(img)
    except Exception as e:
        print(json.dumps({"error":"ocr_failed","message":str(e)}))
        return

    lines = [l.strip() for l in text.splitlines() if l.strip()]
    parsed = normalize_and_extract(lines)

    out = {
        "raw_text": text,
        "lines": lines,
        "parsed": parsed
    }
    print(json.dumps(out, indent=2))
    return

if __name__ == "__main__":
    main()
