"""Venta por fecha y producto para el filtro de fechas de Ventas (datos_publicados/ventas_dia.json).

Uso:  python -m cuma.ventas_dia ruta/Datos_Cuma….xlsx

Lee la hoja «Ventas» (una línea por producto de cada factura, sin IVA, sin hora) y la cruza con el catálogo
publicado (indicadores.json → det.p) para usar los mismos índices de producto que el resto del tablero.
Solo escribe cifras agregadas por día: ningún documento ni dato de clientes sale de aquí.

Formato (montos en centavos, días contados desde «desde»):
  p: [[producto, Δdía, venta, costo, facturas, Δdía, …], …]   costo = venta del día × costo/venta del producto en ese mes
  c: [[categoría, Δdía, facturas, …], …]                        facturas con al menos un producto de la categoría
  v, n: venta y facturas de cada día (todas las líneas; facturas de clientes sin devoluciones, como el indicador I11)
"""
import collections
import datetime as dt
import json
import os
import re
import sys
import unicodedata

import pandas as pd

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SALIDA = os.path.join(BASE, "datos_publicados", "ventas_dia.json")
INDICADORES = os.path.join(BASE, "datos_publicados", "indicadores.json")


def _nombre(s):
    s = unicodedata.normalize("NFKD", str(s)).encode("ascii", "ignore").decode().lower()
    s = re.sub(r"(\d)\s*gr\b", r"\1g", s)
    return " ".join(s.split())


def construir(ruta_excel, det):
    v = pd.read_excel(ruta_excel, sheet_name="Ventas", dtype={"Referencia Interna": str})
    v["fecha"] = pd.to_datetime(v["Fecha de la factura"]).dt.normalize()
    v["mes"] = v["fecha"].dt.strftime("%Y-%m")
    v["clave"] = v["Referencia Interna"].fillna("").astype(str).str.strip() + "|" + v["Producto"].astype(str)
    meses = det["meses"]
    v = v[v["mes"].isin(meses)].copy()
    v["mi"] = v["mes"].map(meses.index)

    # venta y costo de cada producto publicado por mes (centavos)
    pv, NM = det["pv"], len(meses)
    VP = collections.defaultdict(lambda: [0] * NM)
    CP = collections.defaultdict(lambda: [0] * NM)
    for i in range(0, len(pv), 6):
        VP[pv[i]][pv[i + 1]] += pv[i + 2]
        CP[pv[i]][pv[i + 1]] += pv[i + 3]

    # cada clave (referencia + nombre) va al producto publicado del mismo nombre cuya venta mensual más se le parece;
    # sin nombre igual, al de venta mensual idéntica
    ev = v.groupby(["clave", "mi"])["Importe"].sum()
    EV = collections.defaultdict(lambda: [0] * NM)
    for (k, mi), x in ev.items():
        EV[k][mi] = round(x * 100)
    por_nombre = collections.defaultdict(list)
    for i, n in enumerate(det["p"]["n"]):
        por_nombre[_nombre(n)].append(i)
    por_venta = collections.defaultdict(list)
    for p, vec in VP.items():
        por_venta[tuple(vec)].append(p)
    dist = lambda a, b: sum(abs(x - y) for x, y in zip(a, b))
    mapa, sueltas = {}, []
    for k, vec in EV.items():
        cand = por_nombre.get(_nombre(k.split("|", 1)[1])) or por_venta.get(tuple(vec)) or []
        if cand:
            mapa[k] = min(cand, key=lambda p: dist(vec, VP.get(p, [0] * NM)))
        else:
            sueltas.append(k)
    v["p"] = v["clave"].map(mapa)

    desde, hasta = v["fecha"].min(), v["fecha"].max()
    v["d"] = (v["fecha"] - desde).dt.days
    ND = int(v["d"].max()) + 1

    # costo del día = venta del día × costo/venta del producto en ese mes (así cada mes suma lo publicado)
    def razon(p, mi):
        if VP[p][mi] > 0:
            return CP[p][mi] / VP[p][mi]
        tv, tc = sum(x for x in VP[p] if x > 0), sum(c for x, c in zip(VP[p], CP[p]) if x > 0)
        return tc / tv if tv > 0 else 0.0

    con = v.dropna(subset=["p"]).astype({"p": int})
    g = con.groupby(["p", "d", "mi"]).agg(V=("Importe", "sum"), N=("Documento SRI", "nunique")).reset_index()
    filas = collections.defaultdict(list)
    for r in g.itertuples(index=False):
        vc = round(r.V * 100)
        filas[r.p].append((r.d, vc, round(vc * razon(r.p, r.mi)), int(r.N)))
    prod = []
    for p in sorted(filas):
        a, ult = [p], 0
        for d, vc, cc, n in sorted(filas[p]):
            a += [d - ult, vc, cc, n]
            ult = d
        prod.append(a)

    pc = det["p"]["c"]
    con["cat"] = con["p"].map(lambda p: pc[p])
    gc = con.groupby(["cat", "d"])["Documento SRI"].nunique()
    cats = collections.defaultdict(list)
    for (c, d), n in gc.items():
        cats[int(c)].append((int(d), int(n)))
    cat = []
    for c in sorted(cats):
        a, ult = [c], 0
        for d, n in sorted(cats[c]):
            a += [d - ult, n]
            ult = d
        cat.append(a)

    dv = v.groupby("d")["Importe"].sum()
    dn = v[v["Tipo"] == "FACTURA CLIENTE"].groupby("d")["Documento SRI"].nunique()
    sal = {
        "desde": str(desde.date()), "hasta": str(hasta.date()), "meses": meses, "np": len(det["p"]["n"]),
        "v": [round(float(dv.get(d, 0)) * 100) for d in range(ND)],
        "n": [int(dn.get(d, 0)) for d in range(ND)],
        "p": prod, "c": cat,
    }
    return sal, sueltas, v


def main(ruta_excel):
    with open(INDICADORES, encoding="utf-8") as fh:
        D = json.load(fh)
    sal, sueltas, v = construir(ruta_excel, D["det"])
    with open(SALIDA, "w", encoding="utf-8") as fh:
        json.dump(sal, fh, ensure_ascii=False, separators=(",", ":"))
    sin = v[v["p"].isna()]["Importe"].sum()
    print(f"{SALIDA}: {sal['desde']} a {sal['hasta']}, {len(sal['p'])} productos, {os.path.getsize(SALIDA) / 1e6:.2f} MB")
    print(f"líneas sin producto publicado: {len(sueltas)} claves, USD {sin:,.2f} (cuentan en el total del día)")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
