"use strict";

class Carrusel {

    constructor(busqueda) {
        this.busqueda = busqueda;   // etiquetas que se buscan en Flickr
        this.actual = 0;            // foto que se está viendo
        this.maximo = 4;            // índice de la última foto (5 fotos: 0..4)
        this.fotografias = [];
    }

    // Llamada AJAX con jQuery al feed público de Flickr (devuelve JSON)
    getFotografias() {
        const url = "https://api.flickr.com/services/feeds/photos_public.gne?jsoncallback=?";

        $.getJSON(url, {
            tags: this.busqueda,
            tagmode: "any",
            format: "json"
        })
            .done((datos) => {
                this.procesarJSONFotografias(datos);
                this.mostrarFotografias();
            })
            .fail(() => {
                console.error("No se han podido obtener las fotografías de Flickr");
            });
    }

    // Se quedan 5 fotografías y se cambia el sufijo _m (240px) por _z (640px en el lado mayor)
    procesarJSONFotografias(datos) {
        this.fotografias = datos.items.slice(0, this.maximo + 1).map(item => ({
            titulo: item.title,
            url: item.media.m.replace("_m.", "_z.")
        }));
        this.maximo = this.fotografias.length - 1;
    }

    // Artículo con el h2 y la primera imagen, situado justo después del h2 de main
    mostrarFotografias() {
        if (this.fotografias.length === 0) {
            return;
        }

        const articulo = $("<article></article>");
        articulo.append($("<h2></h2>").text("Instantáneas de LaVuelta"));
        articulo.append($("<img>").attr({
            src: this.fotografias[0].url,
            alt: this.textoAlternativo(0)
        }));

        $("main > h2").after(articulo);

        // Cada 3 segundos se cambia la foto; bind conserva el this del objeto Carrusel
        setInterval(this.cambiarFotografia.bind(this), 3000);
    }

    cambiarFotografia() {
        this.actual = (this.actual < this.maximo) ? this.actual + 1 : 0;

        $("article h2 + img").attr({
            src: this.fotografias[this.actual].url,
            alt: this.textoAlternativo(this.actual)
        });
    }

    textoAlternativo(indice) {
        const titulo = this.fotografias[indice].titulo.trim();
        return titulo.length > 0 ? titulo : "Fotografía de La Vuelta " + (indice + 1);
    }
}
