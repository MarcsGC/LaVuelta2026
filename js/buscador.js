"use strict";

class Buscador {

    constructor() {
        const busqueda = document.querySelector("search");

        this.imagen = busqueda.querySelector("label img");
        this.campo = busqueda.querySelector("input");

        // Clic en la lupa: bind para que "this" siga siendo el objeto Buscador
        this.imagen.addEventListener("click", this.buscar.bind(this));

        // Tecla intro dentro del campo de búsqueda
        this.campo.addEventListener("keypress", (evento) => {
            if (evento.key === "Enter") {
                this.buscar();
            }
        });
    }

    buscar() {
        this.limpiar_busqueda();

        const resultados = [];
        const texto_buscar = this.campo.value.trim();

        if (texto_buscar.length > 0) {
            // Se escapan los caracteres especiales para buscar el texto literal
            const texto_escapado = texto_buscar.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

            // 1) Expresión regular: g = todas las apariciones, i = sin distinguir mayúsculas
            const regexp = new RegExp(texto_escapado, "gi");

            // 2) TreeWalker que recorre solo los nodos de texto del body
            const recorrido = document.createTreeWalker(
                document.querySelector("body"), NodeFilter.SHOW_TEXT);

            // 3) Primer nodo
            let nodo = recorrido.nextNode();

            // 4) Se guardan los nodos que contienen el texto buscado
            while (nodo) {
                const excluido = nodo.parentElement.closest("search, select, textarea, script, style");
                if (!excluido && regexp.test(nodo.textContent)) {
                    resultados.push(nodo);
                }
                regexp.lastIndex = 0; // test() con "g" recuerda la posición: se reinicia
                nodo = recorrido.nextNode();
            }

            // 5) Se resalta cada aparición con <mark> sin tocar el resto del elemento padre
            resultados.forEach(nodo => {
                const partes = nodo.textContent.split(new RegExp(`(${texto_escapado})`, "gi"));
                nodo.replaceWith(...partes.map((parte, indice) => {
                    if (indice % 2 === 0) return document.createTextNode(parte);
                    const marca = document.createElement("mark");
                    marca.textContent = parte;
                    return marca;
                }));
            });
        }
    }

    limpiar_busqueda() {
        const marcas = document.querySelectorAll("mark");

        marcas.forEach(marca => {
            marca.replaceWith(document.createTextNode(marca.textContent));
        });

        // Une los nodos de texto contiguos que quedan tras quitar los <mark>
        document.body.normalize();
    }
}

const buscador = new Buscador();
