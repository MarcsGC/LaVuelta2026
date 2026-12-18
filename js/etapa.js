
"use strict";

class Etapa {

    constructor() {
        this.xml = null;

        // API File: al seleccionar el archivo en el input se lee su contenido
        this.selector = document.querySelector("#archivoXML");
        this.selector.addEventListener("change", this.cargarArchivo.bind(this));
    }

    // Lectura del archivo etapaEsquema.xml desde la máquina cliente con FileReader
    cargarArchivo(evento) {

        const archivo = evento.target.files[0];

        if (!archivo) {
            return;
        }

        const lector = new FileReader();

        lector.onload = () => {
            this.xml = $.parseXML(lector.result);
            this.procesarXML();
        };

        lector.onerror = () => {
            console.error("No se ha podido leer el archivo", archivo.name);
        };

        lector.readAsText(archivo);
    }

    procesarXML() {

        this.actualizarTitulo();
        this.generarInformacionGeneral();
        this.generarClasificaciones();
        this.generarMultimedia();
        this.generarAltimetria();

        // Carga del mapa dinámico mediante el archivo KML
        const cargador = new CargadorKML("xml/etapa.kml");
        cargador.leerArchivoKML();

        this.limpiarSelector();
    }

    // Elimina el label y el input usados para seleccionar el archivo
    limpiarSelector() {
        $("label[for='archivoXML']").remove();
        $("#archivoXML").remove();
    }

    // Devuelve el texto de un elemento del XML
    dato(nombre) {

        return $(this.xml).find(nombre).first().text().trim();

    }

    // "2026-09-09" -> "09/09/2026"
    formatearFecha(fecha) {

        const [anio, mes, dia] = fecha.split("-");

        return dia + "/" + mes + "/" + anio;

    }

    // Duración ISO 8601 -> formato legible
    formatearDuracion(duracion) {

        const partes = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(duracion || "");

        if (!partes) {
            return duracion;
        }

        const texto = [];

        if (partes[1]) {
            texto.push(partes[1] + " h");
        }

        if (partes[2]) {
            texto.push(partes[2] + " min");
        }

        if (partes[3]) {
            texto.push(partes[3] + " s");
        }

        return texto.length > 0 ? texto.join(" ") : "0 s";

    }

    coordenadas(nombre) {

        const punto = $(this.xml).find(nombre).first();

        return "latitud " + punto.children("latitud").text() +
            "º, longitud " + punto.children("longitud").text() +
            "º, altitud " + punto.children("altitud").text() + " m";

    }

    actualizarTitulo() {

        $("main > h2").text(
            "Etapa " + this.dato("numero") + ": " +
            this.dato("ciudadCom") + " a " +
            this.dato("ciudadFin") +
            " (" + this.formatearFecha(this.dato("fecha")) + ")"
        );

    }

    generarInformacionGeneral() {

        const raiz = $(this.xml).find("etapa").first();

        const seccion = $("<section></section>");

        seccion.append(
            $("<h3></h3>").text("Datos")
        );

        const datos = $("<ul></ul>");

        [
            "Longitud: " + this.dato("longitudEtapa") + " km",
            "Desnivel positivo: " + this.dato("desnivel") + " m",
            "Tipo de etapa: " + raiz.attr("tipo").replaceAll("_", " "),
            "Velocidad media del ganador: " + this.dato("velocidad") + " km/h",
            "Tiempo del ganador: " +
                this.formatearDuracion(this.dato("tiempo")),
            "Coordenadas de la salida: " +
                this.coordenadas("salida"),
            "Coordenadas de la meta: " +
                this.coordenadas("meta")

        ].forEach(texto => {

            datos.append(
                $("<li></li>").text(texto)
            );

        });

        seccion.append(datos);

        seccion.append(
            $("<h4></h4>").text("Referencias")
        );

        const referencias = $("<ul></ul>");

        $(this.xml).find("referencia").each((indice, referencia) => {

            const url = $(referencia).text().trim();

            referencias.append(
                $("<li></li>").append(
                    $("<a></a>")
                        .attr({
                            href: url,
                            target: "_blank",
                            rel: "noopener noreferrer"
                        })
                        .text(url)
                )
            );

        });

        seccion.append(referencias);

        $("main").append(seccion);

    }

    // Lista ordenada de una clasificación
    crearClasificacion(titulo, selector) {

        const elementos = [];

        elementos.push(
            $("<h4></h4>").text(titulo)
        );

        const lista = $("<ol></ol>");

        $(this.xml).find(selector).each((indice, elemento) => {

            const diferencia = $(elemento).attr("diferencia");

            let texto = $(elemento).attr("nombre");

            if (diferencia && diferencia !== "PT0S") {

                texto += " (+" +
                    this.formatearDuracion(diferencia) + ")";

            } else if (indice > 0) {

                texto += " (mismo tiempo)";

            }

            lista.append(
                $("<li></li>").text(texto)
            );

        });

        elementos.push(lista);

        return elementos;

    }

    generarClasificaciones() {

        const seccion = $("<section></section>");

        seccion.append(
            $("<h3></h3>").text("Clasificaciones")
        );

        seccion.append(
            this.crearClasificacion(
                "Clasificación de la etapa",
                "clasificadosEtapa corredor"
            )
        );

        seccion.append(
            this.crearClasificacion(
                "Clasificación general",
                "clasificadosGeneral corredor"
            )
        );

        seccion.append(
            this.crearClasificacion(
                "Clasificación general por equipos",
                "tresPrimerosEquipos equipo"
            )
        );

        $("main").append(seccion);

    }

    // "multimedia/grupoSalida.jpg" -> "grupo salida"
    nombreArchivo(ruta) {

        const nombre = ruta.split("/").pop()
            .replace(/\.[^.]+$/, "");

        return nombre
            .replace(/([a-z])([A-Z0-9])/g, "$1 $2")
            .toLowerCase();

    }

    generarMultimedia() {

        const seccion = $("<section></section>");

        seccion.append(
            $("<h3></h3>").text("Multimedia")
        );

        // Fotografías
        $(this.xml).find("fotografia").each((indice, foto) => {

            const ruta = $(foto).text().trim();

            seccion.append(
                $("<img>").attr({
                    src: ruta,
                    alt: "Fotografía de la etapa: " +
                        this.nombreArchivo(ruta)
                })
            );

        });

        // Vídeos
        $(this.xml).find("video").each((indice, video) => {

            const ruta = $(video).text().trim();

            const elemento = $("<video></video>")
                .attr("controls", "controls");

            elemento.append(
                $("<source></source>").attr({
                    src: ruta,
                    type: "video/mp4"
                })
            );

            seccion.append(elemento);

        });

        // Sonidos
        $(this.xml).find("sonido").each((indice, sonido) => {

            const ruta = $(sonido).text().trim();

            const elemento = $("<audio></audio>")
                .attr("controls", "controls");

            elemento.append(
                $("<source></source>").attr({
                    src: ruta,
                    type: "audio/mpeg"
                })
            );

            seccion.append(elemento);

        });

        $("main").append(seccion);

    }

    generarAltimetria() {

        const seccion = $("<section></section>");

        seccion.append(
            $("<h3></h3>").text("Altimetría")
        );

        const imagen = $("<img>").attr({
            src: "xml/altimetria.svg",
            alt: "Gráfico de la altimetría de la etapa " +
                this.dato("numero")
        });

        imagen.on("error", () => {
            console.error("No se ha podido cargar xml/altimetria.svg");
        });

        seccion.append(imagen);

        $("main").append(seccion);

    }

}


class CargadorKML {

    constructor(ruta_kml) {

        this.ruta_kml = ruta_kml;
        this.xml = null;
        this.puntos_kml = [];
        this.salida = null;

    }

    // Lectura del archivo KML mediante fetch()
    async leerArchivoKML() {

        try {

            const respuesta = await fetch(this.ruta_kml);

            if (!respuesta.ok) {

                throw new Error(
                    "Error " + respuesta.status +
                    " al leer " + this.ruta_kml
                );

            }

            this.xml = await respuesta.text();

            this.procesarArchivoKML();

            this.insertarCapaKML();

        } catch (error) {

            console.error("Error al cargar el KML:", error);

        }

    }

    // "lon,lat,alt" -> [lat, lon]
    convertirCoordenadas(texto) {

        const [longitud, latitud] = texto.split(",").map(Number);

        return [latitud, longitud];

    }

    procesarArchivoKML() {

        const documento = new DOMParser()
            .parseFromString(this.xml, "application/xml");

        if (documento.querySelector("parsererror")) {
            throw new Error("El archivo KML contiene errores de formato");
        }

        // Todos los puntos del recorrido
        const linea = documento.querySelector("LineString coordinates");

        if (!linea) {
            throw new Error("No se encuentra LineString coordinates en el KML");
        }

        this.puntos_kml = linea.textContent.trim()
            .split(/\s+/)
            .map(punto => this.convertirCoordenadas(punto));

        // Punto de salida
        const placemarkSalida = Array.from(
            documento.querySelectorAll("Placemark")
        ).find(p =>
            p.querySelector("name")?.textContent.trim() === "Salida"
        );

        this.salida = placemarkSalida
            ? this.convertirCoordenadas(
                placemarkSalida.querySelector("Point coordinates")
                    .textContent.trim()
            )
            : this.puntos_kml[0];

    }

    insertarCapaKML() {

        const seccion = $("<section></section>");

        seccion.append(
            $("<h3></h3>").text("Mapa dinámico")
        );

        // El tamaño del mapa se define en layout.css (main > section > div)
        const contenedor = $("<div></div>");

        seccion.append(contenedor);

        $("main").append(seccion);

        const mapa = L.map(contenedor[0]);

        L.tileLayer(
            "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
            {
                maxZoom: 19,
                attribution:
                    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            }
        ).addTo(mapa);

        // Dibujar recorrido
        L.polyline(this.puntos_kml, {
            color: "#C00000",
            weight: 4
        }).addTo(mapa);

        // Marcador de salida
        L.marker(this.salida, {
            title: "Salida de la etapa",
            alt: "Salida de la etapa"
        })
            .addTo(mapa)
            .bindPopup("Salida de la etapa");

        // Encuadre del mapa
        const limites = L.latLngBounds([this.salida]);

        this.puntos_kml.forEach(([lat, lon]) => {

            limites.extend([lat, lon]);

            limites.extend([
                2 * this.salida[0] - lat,
                2 * this.salida[1] - lon
            ]);

        });

        mapa.setView(
            this.salida,
            mapa.getBoundsZoom(limites)
        );

    }

}
