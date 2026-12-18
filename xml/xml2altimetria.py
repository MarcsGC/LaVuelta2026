"""
xml2altimetria.py - Genera el perfil altimétrico de la etapa (altimetria.svg)
a partir de etapaEsquema.xml usando expresiones XPath y programación
orientada a objetos.

El SVG incluye viewBox, width="640" y una altura proporcional para poder
mostrarlo en etapa.html (práctica 10).

Uso: python xml2altimetria.py [etapaEsquema.xml] [altimetria.svg]
"""

import sys
import xml.etree.ElementTree as ET


class Svg:
    """Genera el código de un archivo SVG."""

    def __init__(self, ancho, alto, anchoVisible):
        altoVisible = round(alto / (ancho / anchoVisible))
        self.raiz = ET.Element('svg', xmlns='http://www.w3.org/2000/svg', version='1.1',
                               viewBox=f'0 0 {ancho} {alto}',
                               width=str(anchoVisible), height=str(altoVisible))

    def addRect(self, x, y, ancho, alto, relleno):
        ET.SubElement(self.raiz, 'rect', {'x': str(x), 'y': str(y), 'width': str(ancho),
                                          'height': str(alto), 'fill': relleno})

    def addLine(self, x1, y1, x2, y2, trazo, grosor):
        ET.SubElement(self.raiz, 'line', {'x1': f'{x1:.1f}', 'y1': f'{y1:.1f}', 'x2': f'{x2:.1f}',
                                          'y2': f'{y2:.1f}', 'stroke': trazo,
                                          'stroke-width': str(grosor)})

    def addPolyline(self, puntos, trazo, grosor, relleno):
        ET.SubElement(self.raiz, 'polyline', {'points': puntos, 'stroke': trazo,
                                              'stroke-width': str(grosor), 'fill': relleno})

    def addText(self, texto, x, y, tamano, vertical=False, anclaje='start'):
        atributos = {'x': f'{x:.1f}', 'y': f'{y:.1f}', 'font-family': 'Arial, sans-serif',
                     'font-size': str(tamano), 'text-anchor': anclaje}
        if vertical:
            atributos['transform'] = f'rotate(-90 {x:.1f} {y:.1f})'
        ET.SubElement(self.raiz, 'text', atributos).text = texto

    def escribir(self, nombreArchivo):
        arbol = ET.ElementTree(self.raiz)
        ET.indent(arbol)
        arbol.write(nombreArchivo, encoding='utf-8', xml_declaration=True)


class CreadorAltimetria:
    """Lee etapaEsquema.xml con XPath y dibuja el perfil de la etapa."""

    NS = {'u': 'http://www.uniovi.es'}
    ANCHO, ALTO = 1700, 800          # tamaño del rectángulo de dibujo (viewBox)
    X0, Y0 = 90, 660                 # origen de los ejes
    ANCHO_GRAFICO, ALTO_GRAFICO = 1560, 280

    def __init__(self, archivoXML, archivoSVG):
        self.archivoXML = archivoXML
        self.archivoSVG = archivoSVG
        self.puntos = []             # (distancia km, altitud m, nombre)
        self.titulo = ''

    def valor(self, nodo, hijo):
        return float(nodo.find('u:' + hijo, self.NS).text)

    def procesar(self):
        raiz = ET.parse(self.archivoXML).getroot()
        self.titulo = ('Etapa ' + raiz.find('u:numero', self.NS).text + ': ' +
                       raiz.find('u:nombre', self.NS).text)
        longitudEtapa = float(raiz.find('u:longitudEtapa', self.NS).text)

        salida = raiz.find('./u:salida', self.NS)
        self.puntos.append((0.0, self.valor(salida, 'altitud'), 'Salida'))

        for nodo in (raiz.findall('./u:hitos/*', self.NS) +
                     raiz.findall('./u:puntosAnonimos/u:puntoAnonimo', self.NS)):
            self.puntos.append((self.valor(nodo, 'distancia'), self.valor(nodo, 'altitud'),
                                nodo.get('nombre', '')))

        meta = raiz.find('./u:meta', self.NS)
        self.puntos.append((longitudEtapa, self.valor(meta, 'altitud'), 'Meta'))
        self.puntos.sort(key=lambda p: p[0])

    def generar(self):
        svg = Svg(self.ANCHO, self.ALTO, 640)
        svg.addRect(0, 0, self.ANCHO, self.ALTO, 'white')

        maxDistancia = max(p[0] for p in self.puntos)
        maxAltitud = max(p[1] for p in self.puntos)
        # Escala vertical redondeada a la decena superior para dejar aire al perfil
        techo = (int(maxAltitud // 50) + 1) * 50
        ex = self.ANCHO_GRAFICO / maxDistancia
        ey = self.ALTO_GRAFICO / techo

        def x(d): return self.X0 + d * ex
        def y(a): return self.Y0 - a * ey

        svg.addText(self.titulo, self.ANCHO / 2, 45, 34, anclaje='middle')

        # Ejes y escala vertical
        svg.addLine(self.X0, self.Y0, self.X0 + self.ANCHO_GRAFICO, self.Y0, 'black', 2)
        svg.addLine(self.X0, self.Y0, self.X0, self.Y0 - self.ALTO_GRAFICO, 'black', 2)
        for altitud in range(0, techo + 1, 25):
            svg.addLine(self.X0 - 8, y(altitud), self.X0, y(altitud), 'black', 2)
            svg.addText(f'{altitud} m', self.X0 - 12, y(altitud) + 6, 16, anclaje='end')

        # Perfil cerrado contra el eje horizontal (efecto suelo)
        vertices = [f'{x(0):.1f},{self.Y0}']
        vertices += [f'{x(d):.1f},{y(a):.1f}' for d, a, _ in self.puntos]
        vertices.append(f'{x(maxDistancia):.1f},{self.Y0}')
        svg.addPolyline(' '.join(vertices), 'darkgreen', 3, 'lightgreen')

        # Referencias de cada punto: distancia (horizontal) y nombre o altitud (vertical)
        ultimaX = None
        for d, a, nombre in self.puntos:
            svg.addLine(x(d), y(a), x(d), self.Y0, 'gray', 1)
            # Se omite la distancia si queda pegada a la anterior para que no se solapen
            if ultimaX is None or x(d) - ultimaX >= 40:
                svg.addText(f'{d:g}', x(d), self.Y0 + 24, 14, anclaje='middle')
                ultimaX = x(d)
            etiqueta = f'{nombre} ({a:g} m)' if nombre else f'{a:g} m'
            svg.addText(etiqueta, x(d) + 5, y(a) - 8, 14, vertical=True)

        svg.addText('Distancia (km)', self.X0 + self.ANCHO_GRAFICO / 2, self.Y0 + 60, 18, anclaje='middle')
        svg.escribir(self.archivoSVG)
        print(f'Archivo {self.archivoSVG} generado correctamente.')


if __name__ == '__main__':
    entrada = sys.argv[1] if len(sys.argv) > 1 else 'etapaEsquema.xml'
    salidaSVG = sys.argv[2] if len(sys.argv) > 2 else 'altimetria.svg'
    creador = CreadorAltimetria(entrada, salidaSVG)
    creador.procesar()
    creador.generar()
