"use strict";

class Formulario {

    constructor() {
        this.puntuacion = 0;

        this.dureza = 0;
        this.descripcion = "";
        this.usuario = "";

        const boton = document.querySelector('button[type="submit"]');

        boton.addEventListener("click", (event) => {
            this.analizar(event);
        });
    }

    analizar(event) {
        event.preventDefault();

        this.puntuacion = 0;

        const form = event.target.closest("form");

        const numero = form.querySelector('input[name="numero-etapa"]').value;
        const fecha = form.querySelector('input[name="fecha-etapa"]').value;
        const salida = form.querySelector('select[name="salida"]').value;
        const llegada = form.querySelector('select[name="llegada"]').value;
        const tipo = form.querySelector('input[name="tipo_etapa"]:checked');
        const hitos = Array.from(
            form.querySelectorAll('input[name="hitos"]:checked')
        ).map(hito => hito.value).sort();
        const longitud = form.querySelector('input[name="longitud"]').value;
        const desnivel = form.querySelector('input[name="desnivel"]').value;

        // Respuestas incluidas en la calificación
        if (numero === "18") this.puntuacion++;
        if (fecha === "2026-09-10") this.puntuacion++;
        if (salida === "el_puerto_de_santa_maria") this.puntuacion++;
        if (llegada === "jerez_de_la_frontera") this.puntuacion++;
        if (tipo !== null && tipo.value === "cri") this.puntuacion++;
        // Contrarreloj individual: no tiene puertos ni sprints
        if (hitos.join(",") === "ninguno") this.puntuacion++;
        if (parseFloat(longitud) === 32.1) this.puntuacion++;
        if (desnivel === "217") this.puntuacion++;

        // Respuestas que no puntúan
        this.dureza = form.querySelector('input[name="dureza"]').value;
        this.descripcion = form.querySelector('textarea[name="descripcion"]').value;
        this.usuario = form.querySelector('input[name="usuario"]').value;

        this.calificar();
    }

    calificar() {
        const anterior = document.querySelector("form + p");
        if (anterior !== null) {
            anterior.remove();
        }

        const parrafo = document.createElement("p");
        parrafo.textContent = this.usuario + " has obtenido " + this.puntuacion +
            " puntos, la dureza que has asignado a la etapa es " + this.dureza +
            " y tu descripción " + this.descripcion;

        const form = document.querySelector("form");
        form.insertAdjacentElement("afterend", parrafo);
    }
}

const formulario = new Formulario();
