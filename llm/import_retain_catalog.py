"""Create a private draft catalog from an existing XLSX; never modify the workbook.

python -m llm.import_retain_catalog "C:\\AI-Test\\Retain Testing 2026.xlsx"
Review data/retain-film-catalog.draft.json before activating it.
"""
import argparse
import json
import re
from collections import defaultdict
from pathlib import Path
from llm.retain_catalog import DEFAULT, ROOT, validate_catalog

def draft_from_rows(rows):
    groups=defaultdict(set)
    skipped=0
    for film, form, pallet in rows:
        film=str(film or "").strip().upper()
        form=str(form or "").strip().upper()
        pallet=str(pallet or "").strip().upper()
        if not film or not form or not re.fullmatch(r"P[0-9]{3,}",pallet):
            skipped+=1
            continue
        groups[(film,pallet[:4])].add(form)
    conflicts={f"{film}:{line}":sorted(values) for (film,line),values in groups.items() if len(values)>1}
    entries={f["code"]:{"code":f["code"],"formula":f["formula"],"aliases":list(f["aliases"]),"by_line":dict(f["by_line"])} for f in DEFAULT}
    for (film,line),values in groups.items():
        if len(values)!=1: continue
        value=next(iter(values))
        entry=entries.setdefault(film,{"code":film,"formula":"","aliases":[],"by_line":{}})
        old=entry["by_line"].get(line) or entry["formula"]
        if old and old!=value:
            conflicts[f"{film}:{line}"]=sorted({old,value})
            continue
        entry["by_line"][line]=value
    return validate_catalog(sorted(entries.values(),key=lambda f:f["code"])),conflicts,skipped

def workbook_rows(path):
    from openpyxl import load_workbook
    book=load_workbook(path,read_only=True,data_only=True)
    found=False
    try:
        for sheet in book:
            columns=None
            for index,row in enumerate(sheet.iter_rows(values_only=True)):
                if columns is None:
                    if index>=30: break
                    normalized=[str(v or "").strip().lower() for v in row]
                    if all(k in normalized for k in ("film type","formula","pallet number")):
                        columns=[normalized.index(k) for k in ("film type","formula","pallet number")]
                        found=True
                    continue
                yield tuple(row[i] if i<len(row) else None for i in columns)
        if not found: raise ValueError("No sheet with Film Type, Formula and Pallet Number headers.")
    finally:
        book.close()

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("workbook",type=Path)
    args=parser.parse_args()
    entries,conflicts,skipped=draft_from_rows(workbook_rows(args.workbook))
    target=ROOT/"data"/"retain-film-catalog.draft.json"
    target.parent.mkdir(parents=True,exist_ok=True)
    with target.open("x",encoding="utf-8") as file:
        json.dump({"films":entries,"conflicts":conflicts,"skipped_rows":skipped},file,indent=2)
    print(f"Draft saved privately: {target}. {len(entries)} film codes; {len(conflicts)} conflicts; {skipped} incomplete rows.")
    print("Review conflicts. Copy only the films array to data/retain-film-catalog.json. The source workbook is unchanged.")

if __name__=="__main__":
    main()
