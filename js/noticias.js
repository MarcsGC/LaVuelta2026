"use strict";

class Noticias {

    constructor(busqueda, busquedaAlternativa) {
        this.busqueda = busqueda;
        this.busquedaAlternativa = busquedaAlternativa;
        this.url = "https://api.thenewsapi.com/v1/news/all";
        this.apiKey = "OsY9fh5Olh98IurT1EZEXPrlKaa9t6r8nMkDrPn9";
    }

    // Llamada con fetch(): devuelve una promesa de la que se obtiene el JSON
    buscar(termino = this.busqueda) {
        const parametros = new URLSearchParams({
            api_token: this.apiKey,
            search: termino,
            language: "es,en",
            sort: "published_at"
        });

        return fetch(this.url + "?" + parametros.toString())
            .then(respuesta => {
                if (!respuesta.ok) {
                    throw new Error("Error " + respuesta.status + " al consultar TheNewsApi");
                }
                return respuesta.json();
            })
            .then(datos => {
                // Si no hay noticias del equipo se repite la búsqueda con un término más general
                if ((datos.data || []).length === 0 && termino !== this.busquedaAlternativa) {
                    return this.buscar(this.busquedaAlternativa);
                }
                this.procesarInformacion(datos);
            })
            .catch(error => {
                console.error(error);
                this.procesarInformacion({ data: [] });
            });
    }

    // Se extraen de cada noticia el titular, la entradilla y el enlace a la fuente
    procesarInformacion(datos) {
        const noticias = (datos.data || []).map(noticia => ({
            titular: noticia.title,
            entradilla: noticia.description || noticia.snippet || "",
            enlace: noticia.url,
            fuente: noticia.source
        }));

        this.mostrarNoticias(noticias);
    }

    // Sección "Noticias" al final de main, debajo del carrusel
    mostrarNoticias(noticias) {
        const seccion = $("<section></section>");
        seccion.append($("<h3></h3>").text("Noticias"));

        if (noticias.length === 0) {
            seccion.append($("<p></p>").text("No se han encontrado noticias en este momento."));
        }

        noticias.forEach(noticia => {
            const articulo = $("<article></article>");
            articulo.append($("<h4></h4>").text(noticia.titular));
            articulo.append($("<p></p>").text(noticia.entradilla));
            articulo.append($("<p></p>").append(
                $("<a></a>").attr("href", noticia.enlace).text("Leer la noticia en " + noticia.fuente)
            ));
            seccion.append(articulo);
        });

        $("main").append(seccion);
    }
}
