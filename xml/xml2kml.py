"""
xml2kml.py - Genera la planimetría de la etapa (etapa.kml) a partir de
etapaEsquema.xml usando expresiones XPath y programación orientada a objetos.

Colores de los marcadores:
  - rojo:     salida y meta
  - verde:    puertos de montaña
  - azul:     sprints (intermedios y bonificados)
  - amarillo: puntos anónimos

Uso: python xml2kml.py [etapaEsquema.xml] [etapa.kml]
"""

import sys
import xml.etree.ElementTree as ET


class Kml:
    """Genera el código de un archivo KML."""

    def __init__(self, nombre):
        self.raiz = ET.Element('kml', xmlns='http://www.opengis.net/kml/2.2')
        self.documento = ET.SubElement(self.raiz, 'Document')
        ET.SubElement(self.documento, 'name').text = nombre

    def addEstiloIcono(self, identificador, color, mostrarEtiqueta=True):
        estilo = ET.SubElement(self.documento, 'Style', id=identificador)
        icono = ET.SubElement(estilo, 'IconStyle')
        ET.SubElement(icono, 'color').text = color
        if not mostrarEtiqueta:
            # Oculta el nombre sobre el mapa (se ve al pulsar el marcador)
            etiqueta = ET.SubElement(estilo, 'LabelStyle')
            ET.SubElement(etiqueta, 'scale').text = '0'

    def addEstiloLinea(self, identificador, color, grosor):
        estilo = ET.SubElement(self.documento, 'Style', id=identificador)
        linea = ET.SubElement(estilo, 'LineStyle')
        ET.SubElement(linea, 'color').text = color
        ET.SubElement(linea, 'width').text = str(grosor)

    def addPlacemark(self, nombre, estilo, lon, lat, alt):
        marca = ET.SubElement(self.documento, 'Placemark')
        ET.SubElement(marca, 'name').text = nombre
        ET.SubElement(marca, 'styleUrl').text = '#' + estilo
        punto = ET.SubElement(marca, 'Point')
        ET.SubElement(punto, 'coordinates').text = f'{lon},{lat},{alt}'

    def addLineString(self, nombre, estilo, coordenadas):
        marca = ET.SubElement(self.documento, 'Placemark')
        ET.SubElement(marca, 'name').text = nombre
        ET.SubElement(marca, 'styleUrl').text = '#' + estilo
        linea = ET.SubElement(marca, 'LineString')
        ET.SubElement(linea, 'extrude').text = '1'
        ET.SubElement(linea, 'tessellate').text = '1'
        texto = '\n'.join(f'{lon},{lat},{alt}' for lon, lat, alt in coordenadas)
        ET.SubElement(linea, 'coordinates').text = '\n' + texto + '\n'

    def escribir(self, nombreArchivo):
        arbol = ET.ElementTree(self.raiz)
        ET.indent(arbol)
        arbol.write(nombreArchivo, encoding='utf-8', xml_declaration=True)


class ConversorXMLaKML:
    """Lee etapaEsquema.xml con XPath y genera el archivo KML."""

    NS = {'u': 'http://www.uniovi.es'}

    def __init__(self, archivoXML, archivoKML):
        self.archivoXML = archivoXML
        self.archivoKML = archivoKML
        self.raiz = None

    def cargarXML(self):
        self.raiz = ET.parse(self.archivoXML).getroot()

    def coordenadas(self, nodo):
        """Devuelve (longitud, latitud, altitud) de un nodo con coordenadas."""
        lon = nodo.find('u:longitud', self.NS).text.strip()
        lat = nodo.find('u:latitud', self.NS).text.strip()
        alt = nodo.find('u:altitud', self.NS).text.strip()
        return lon, lat, alt

    def nombre(self, nodo, porDefecto):
        return nodo.get('nombre') or porDefecto

    def generar(self):
        self.cargarXML()
        kml = Kml('Planimetría de la etapa ' + self.raiz.find('u:numero', self.NS).text)

        kml.addEstiloIcono('rojo', 'ff0000ff')
        kml.addEstiloIcono('verde', 'ff00ff00')
        kml.addEstiloIcono('azul', 'ffff0000')
        kml.addEstiloIcono('amarillo', 'ff00ffff', mostrarEtiqueta=False)
        kml.addEstiloLinea('linea', 'ff0000ff', 4)

        salida = self.raiz.find('./u:salida', self.NS)
        meta = self.raiz.find('./u:meta', self.NS)

        # Recorrido: salida, hitos y puntos anónimos ordenados por distancia, y meta
        intermedios = (self.raiz.findall('./u:hitos/*', self.NS) +
                       self.raiz.findall('./u:puntosAnonimos/u:puntoAnonimo', self.NS))
        intermedios.sort(key=lambda n: float(n.find('u:distancia', self.NS).text))
        recorrido = ([self.coordenadas(salida)] +
                     [self.coordenadas(n) for n in intermedios] +
                     [self.coordenadas(meta)])
        kml.addLineString('Recorrido de la etapa', 'linea', recorrido)

        kml.addPlacemark('Salida', 'rojo', *self.coordenadas(salida))
        kml.addPlacemark('Meta', 'rojo', *self.coordenadas(meta))

        for puerto in self.raiz.findall('./u:hitos/u:puertoMontana', self.NS):
            kml.addPlacemark(self.nombre(puerto, 'Puerto de montaña'), 'verde', *self.coordenadas(puerto))

        for sprint in self.raiz.findall('./u:hitos/u:sprintIntermedio', self.NS):
            kml.addPlacemark(self.nombre(sprint, 'Sprint intermedio'), 'azul', *self.coordenadas(sprint))

        for sprint in self.raiz.findall('./u:hitos/u:sprintBonificado', self.NS):
            kml.addPlacemark(self.nombre(sprint, 'Sprint bonificado'), 'azul', *self.coordenadas(sprint))

        for punto in self.raiz.findall('./u:puntosAnonimos/u:puntoAnonimo', self.NS):
            kml.addPlacemark(self.nombre(punto, 'Punto'), 'amarillo', *self.coordenadas(punto))

        kml.escribir(self.archivoKML)
        print(f'Archivo {self.archivoKML} generado correctamente.')


if __name__ == '__main__':
    entrada = sys.argv[1] if len(sys.argv) > 1 else 'etapaEsquema.xml'
    salidaKML = sys.argv[2] if len(sys.argv) > 2 else 'etapa.kml'
    ConversorXMLaKML(entrada, salidaKML).generar()
