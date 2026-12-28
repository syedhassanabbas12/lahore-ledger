from fontTools.ttLib import TTFont
import glob
W={'poppins':600,'playfair-display':700,'montserrat':700,'oswald':500,'cormorant-garamond':600,'jost':500}
for n,w in W.items():
    f=glob.glob(f'pk/{n}/package/files/{n}-latin-{w}-normal.woff2')[0];t=TTFont(f);t.flavor=None;t.save(f'fonts/{n}.ttf');print(n)
