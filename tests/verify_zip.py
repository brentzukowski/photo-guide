"""Independent check of a zip made by Photo Guide. Prints JSON:
names (in order), bad (first corrupt member or null), sha256 of each member, and the photo log text."""
import hashlib
import json
import sys
import zipfile

with zipfile.ZipFile(sys.argv[1]) as z:
    names = z.namelist()
    bad = z.testzip()
    hashes = {n: hashlib.sha256(z.read(n)).hexdigest() for n in names}
    log = [n for n in names if n.endswith("_photo-log.csv")]
    csv = z.read(log[0]).decode("utf-8") if log else ""

print(json.dumps({"names": names, "bad": bad, "hashes": hashes, "csv": csv}))
