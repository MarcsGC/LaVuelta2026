
"use strict";

class Ciudad {
    constructor(nombre, pais, gentilicio) {
        this.nombre = nombre;
        this.pais = pais;
        this.gentilicio = gentilicio;
    }

    rellenarAtributos(poblacion, latitud, longitud) {
        this.poblacion = poblacion;
        this.latitud = latitud;
        this.longitud = longitud;
    }

    getCiudad() {
        return this.nombre;
    }

    getPais() {
        return this.pais;
    }

    getInformacionSecundaria() {
        return "<ul><li>Gentilicio: " + this.gentilicio + "</li>" +
            "<li>Población: " + this.poblacion + " habitantes</li></ul>";
    }

    escribeCoordenadas(seccion) {
        const coordenadas = document.createElement("p");
        coordenadas.textContent = "Latitud: " + this.latitud +
            " Longitud: " + this.longitud;

        seccion.appendChild(coordenadas);
    }

    // Llamada AJAX con jQuery a OpenWeatherMap: mode=xml hace que la respuesta sea XML
    getMeteorologia() {
        $.ajax({
            url: "https://api.openweathermap.org/data/2.5/weather",
            method: "GET",
            dataType: "xml",
            data: {
                lat: this.latitud,
                lon: this.longitud,
                mode: "xml",
                units: "metric",
                lang: "es",
                appid: "6862393806df3ba780a33b762d46ff10"
            },
            success: (xml) => {
                this.procesarXML(xml);
                this.mostrarMeteorologia();
            },
            error: () => {
                console.error("No se ha podido obtener la información meteorológica");
            }
        });
    }

    // Extrae del XML los datos que se van a mostrar
    procesarXML(xml) {
        const datos = $(xml);

        this.meteo = {
            temperatura: datos.find("temperature").attr("value"),
            sensacion: datos.find("feels_like").attr("value"),
            humedad: datos.find("humidity").attr("value"),
            presion: datos.find("pressure").attr("value"),
            velocidadViento: datos.find("wind speed").attr("value"),
            direccionViento: datos.find("wind direction").attr("value"),
            nombreDireccion: datos.find("wind direction").attr("name"),
            amanecer: this.horaLocal(datos.find("city sun").attr("rise")),
            atardecer: this.horaLocal(datos.find("city sun").attr("set")),
            descripcion: datos.find("weather").attr("value"),
            icono: datos.find("weather").attr("icon")
        };
    }

    // OpenWeatherMap da las horas del sol en UTC: se pasan a hora local
    horaLocal(fechaUTC) {
        return new Date(fechaUTC + "Z").toLocaleTimeString("es-ES",
            { hour: "2-digit", minute: "2-digit" });
    }

    fechaHoy() {
        const hoy = new Date();
        const dd = String(hoy.getDate()).padStart(2, "0");
        const mm = String(hoy.getMonth() + 1).padStart(2, "0");
        return dd + "/" + mm + "/" + hoy.getFullYear();
    }

    // Sección con el h3, el icono y la lista con los datos
    mostrarMeteorologia() {
        const m = this.meteo;
        const seccion = $("<section></section>");

        seccion.append($("<h3></h3>").text("El tiempo meteorológico hoy (" + this.fechaHoy() + ")"));

        seccion.append($("<img>").attr({
            src: "https://openweathermap.org/img/wn/" + m.icono + "@2x.png",
            alt: "Icono del tiempo: " + m.descripcion
        }));

        const lista = $("<ul></ul>");
        [
            "Temperatura: " + m.temperatura + " ºC",
            "Sensación térmica: " + m.sensacion + " ºC",
            "Humedad: " + m.humedad + " %",
            "Presión atmosférica: " + m.presion + " hPa",
            "Velocidad del viento: " + m.velocidadViento + " m/s",
            "Dirección del viento: " + m.direccionViento + "º" +
                (m.nombreDireccion ? " (" + m.nombreDireccion + ")" : ""),
            "Salida del sol: " + m.amanecer,
            "Puesta del sol: " + m.atardecer
        ].forEach(texto => lista.append($("<li></li>").text(texto)));

        seccion.append(lista);
        $("main").append(seccion);
    }
}

const ciudad = new Ciudad("El Puerto de Santa María", "España", "Portuense");

ciudad.rellenarAtributos(90197, 36.6015, -6.2381);

const seccion = document.createElement("section");

const encabezado = document.createElement("h3");
encabezado.textContent = ciudad.getCiudad() + ", " + ciudad.getPais();

seccion.appendChild(encabezado);

seccion.insertAdjacentHTML("beforeend", ciudad.getInformacionSecundaria());

const encabezadoMeteorologia = document.querySelector("main h2");

encabezadoMeteorologia.insertAdjacentElement("afterend", seccion);

ciudad.escribeCoordenadas(seccion);

ciudad.getMeteorologia();
