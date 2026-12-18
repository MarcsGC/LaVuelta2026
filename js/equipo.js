
"use strict";

class Ciclista {

    constructor(nombre, apellidos, dorsal, nacionalidad,
                nacionalidad_codigo, fecha_nacimiento) {

        this.nombre = nombre;
        this.apellidos = apellidos;
        this.dorsal = dorsal;
        this.nacionalidad = nacionalidad;
        this.nacionalidad_codigo = nacionalidad_codigo;
        this.fecha_nacimiento = fecha_nacimiento;
    }

    getNombreCompleto() {
        return this.nombre + " - " + this.apellidos;
    }

    getDorsal() {
        return this.dorsal;
    }

    getInformacionAdicional() {
        return this.fecha_nacimiento + ", " + this.nacionalidad;
    }
}


class Equipo {

    constructor(nombre, codigo, pais) {

        this.nombre = nombre;
        this.codigo = codigo;
        this.pais = pais;
        this.alineacion = [];
    }

    rellenarAtributos(nombreGerente, categoria, direccion) {

        this.nombreGerente = nombreGerente;
        this.categoria = categoria;
        this.direccion = direccion;
    }

    datosBasicos() {
        return this.nombre + " (" + this.codigo + ")";
    }

    getPais() {
        return this.pais;
    }

    getInformacionSecundaria() {

        return "<ul>" +
            "<li>Director: " + this.nombreGerente + "</li>" +
            "<li>Categoría: " + this.categoria + "</li>" +
            "</ul>";
    }

    getPaginaWeb(seccion) {

        const parrafo = document.createElement("p");
        const enlace = document.createElement("a");

        enlace.href = this.direccion;
        enlace.textContent = "Ficha oficial de " + this.nombre;

        parrafo.appendChild(enlace);
        seccion.appendChild(parrafo);
    }

    async leerEquipo() {

        try {

            const respuesta = await fetch("js/lavuelta.json");

            if (!respuesta.ok) {
                throw new Error("Error al leer el fichero JSON");
            }

            const datos = await respuesta.json();

            const equipo = datos.equipos.find(
                equipo => equipo.codigo_uci === this.codigo
            );

            if (equipo) {
                this.alinearCiclistas(equipo);
            } else {
                console.error("No se ha encontrado el equipo");
            }

        } catch (error) {
            console.error("Error:", error);
        }
    }

    alinearCiclistas(equipo) {

        this.alineacion = [];

        equipo.corredores.forEach(corredor => {

            const ciclista = new Ciclista(
                corredor.nombre,
                corredor.apellidos,
                corredor.dorsal,
                corredor.nacionalidad,
                corredor.nacionalidad_codigo,
                corredor.fecha_nacimiento
            );

            this.alineacion.push(ciclista);
        });
    }

    mostrarAlineacion(seccion) {

        this.alineacion.sort(
            (a, b) => a.dorsal - b.dorsal
        );

        this.alineacion.forEach(ciclista => {

            const elemento = document.createElement("article");

            const encabezado = document.createElement("h4");
            encabezado.textContent = ciclista.getNombreCompleto();

            const imagen = document.createElement("img");
            imagen.src = "multimedia/ciclistaIcon.png";
            imagen.alt = "Icono de ciclista";
            imagen.width = 128;
            imagen.height = 128;

            const dorsal = document.createElement("p");
            dorsal.textContent = ciclista.getDorsal();

            const informacion = document.createElement("p");
            informacion.textContent =
                ciclista.getInformacionAdicional();

            elemento.appendChild(encabezado);
            elemento.appendChild(imagen);
            elemento.appendChild(dorsal);
            elemento.appendChild(informacion);

            seccion.appendChild(elemento);
        });
    }
}


const equipo = new Equipo(
    "Team Jayco AlUla",
    "JAY",
    "Australia"
);

equipo.rellenarAtributos(
    "Brent Copeland",
    "UCI WorldTeam",
    "https://www.lavuelta.es/es/equipo/JAY/team-jayco-alula"
);



const seccion = document.createElement("section");

const encabezado = document.createElement("h3");

encabezado.textContent =
    equipo.datosBasicos() + " - " + equipo.getPais();

seccion.appendChild(encabezado);

seccion.insertAdjacentHTML(
    "beforeend",
    equipo.getInformacionSecundaria()
);


const seccionAlineacion = document.createElement("section");

seccionAlineacion.id = "alineacion";

const encabezadoAlineacion = document.createElement("h3");

encabezadoAlineacion.textContent = "Alineación de corredores";

seccionAlineacion.appendChild(encabezadoAlineacion);



const encabezadoEquipo = document.querySelector("main h2");

encabezadoEquipo.insertAdjacentElement(
    "afterend",
    seccion
);

seccion.insertAdjacentElement(
    "afterend",
    seccionAlineacion
);



async function iniciar() {

    await equipo.leerEquipo();

    equipo.getPaginaWeb(seccion);

    equipo.mostrarAlineacion(seccionAlineacion);
}

iniciar();
