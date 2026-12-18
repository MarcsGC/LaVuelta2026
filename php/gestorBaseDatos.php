<?php
/*
 * Clase GestorBaseDatos - Capa de Modelo y Persistencia (LaVuelta2026)
 * 
 * Gestiona la conexión con el servidor MySQL, la creación y mantenimiento de la
 * base de datos en Tercera Forma Normal (3FN), la importación de datos desde
 * ficheros heterogéneos (SQL, CSV, JSON y XML), la extracción web mediante scraping
 * y las consultas SQL necesarias para generar las clasificaciones oficiales de LaVuelta 2026.
 *
 * v1 - Jaime Solís Martínez 
 * v2 - B. Cristina Pelayo García-Bustelo
 */

declare(strict_types=1);
require_once 'scraper.php';

class GestorBaseDatos
{
    /* URL base que contiene las clasificaciones para usar en el scraper */
    private string $urlBaseEtapa = "https://www.lavuelta.es/es/clasificaciones/etapa-";

    /* Datos de conexión a la base de datos */
    private string $server;    /* Nombre del servidor donde está la base de datos */
    private string $username;  /* Usuario de conexión a la base de datos */
    private string $password;  /* Contraseña de conexión a la base de datos */
    private string $database;  /* Nombre de la base de datos a utilizar */

    public function __construct()
    {
        $this->server = "localhost";
        $this->username = "DBUSERSEW";
        $this->password = "DBPSWDSEW";
        $this->database = "lavuelta2026";
    }
    
    /* Establece una conexión con el servidor de bases de datos MySQL */
    private function conectarServidor(): mysqli
    {
        try {
            return new mysqli($this->server, $this->username, $this->password);
        } catch (mysqli_sql_exception $e) {
            throw new Exception("No se pudo conectar con el servidor de base de datos: " . $e->getMessage());
        }
    }   

    /* Establece una conexión con la base de datos */
    private function conectarBaseDatos(): mysqli
    {
        try {
            $conexion = new mysqli($this->server, $this->username, $this->password, $this->database);
            $conexion->set_charset("utf8mb4"); /* Codificación de caracteres para nombres con tildes */
            return $conexion;
        } catch (mysqli_sql_exception $e) {
            throw new Exception("No se pudo conectar con la base de datos '{$this->database}': " . $e->getMessage());
        }
    }

    /* Lee y valida el contenido de un archivo .sql ubicado en la carpeta scripts-SQL */
    private function leerScriptSQL(string $nombreScript): string
    {
        $ruta = __DIR__ . "/scripts-SQL/" . $nombreScript;

        if (!file_exists($ruta)) {
            throw new Exception("No se encuentra el archivo '$ruta'.");
        }

        $contenido = file_get_contents($ruta);
        if ($contenido === false) {
            throw new Exception("No se pudo leer el contenido de '$ruta'.");
        }

        return $contenido;
    }

    /* Ejecuta un script con varias sentencias SQL y recorre todos sus resultados,
       de forma que se ejecuten todas y, si alguna falla, se lance su excepción */
    private function ejecutarScriptMultiple(mysqli $conexion, string $script): void
    {
        $conexion->multi_query($script);

        do {
            if ($resultado = $conexion->store_result()) {
                $resultado->free();
            }
        } while ($conexion->more_results() && $conexion->next_result());
    }

    /* Crea la base de datos y todas sus tablas ejecutando el script SQL inicial */
    /* Requiere control de excepciones y finally */
    public function crearBaseDatos(): string
    {
        $conexion = null;

        try {
            $script = $this->leerScriptSQL("crearBD-Lavuelta2026.sql");
            $conexion = $this->conectarServidor();
            $conexion->set_charset("utf8mb4");

            /* El script contiene varias sentencias: se envían todas juntas con multi_query */
            $this->ejecutarScriptMultiple($conexion, $script);

            return "Base de datos '{$this->database}' creada correctamente.";
        } catch (Exception $e) {
            return "Error al crear la base de datos: " . $e->getMessage();
        } finally {
            if ($conexion !== null) {
                $conexion->close();
            }
        }
    }

    /* Elimina por completo la base de datos (estructura y datos) ejecutando el script SQL de borrado */
    /* Requiere control de excepciones y finally */
    public function borrarBaseDatos(): string
    {
        $conexion = null;

        try {
            $script = $this->leerScriptSQL("borrarBD-Lavuelta2026.sql");
            $conexion = $this->conectarServidor();

            $this->ejecutarScriptMultiple($conexion, $script);

            return "Base de datos '{$this->database}' borrada correctamente.";
        } catch (Exception $e) {
            return "Error al borrar la base de datos: " . $e->getMessage();
        } finally {
            if ($conexion !== null) {
                $conexion->close();
            }
        }
    }
    
    /* Vacía el contenido de todas las tablas ejecutando el script SQL de reinicialización */
    /* Es necesario reactivar las claves foráneas antes de finalizar el método */ 
    /* Requiere control de excepciones y finally */
    public function inicializarBaseDatos(): string
    {
        $conexion = null;

        try {
            $script = $this->leerScriptSQL("reinicializarBD-Lavuelta2026.sql");
            $conexion = $this->conectarServidor();

            /* El script desactiva las claves foráneas, vacía las tablas y las vuelve a activar */
            $this->ejecutarScriptMultiple($conexion, $script);

            return "Base de datos '{$this->database}' reinicializada correctamente (tablas vacías).";
        } catch (Exception $e) {
            return "Error al reinicializar la base de datos: " . $e->getMessage();
        } finally {
            if ($conexion !== null) {
                /* Si el script falló a mitad, las claves foráneas podrían haber quedado desactivadas:
                   se reactivan siempre antes de cerrar la conexión */
                try {
                    while ($conexion->more_results() && $conexion->next_result()) {
                        /* Se descartan resultados pendientes para poder lanzar la siguiente consulta */
                    }
                    $conexion->query("SET FOREIGN_KEY_CHECKS = 1");
                } catch (Exception $e) {
                    /* La conexión se cierra igualmente */
                }
                $conexion->close();
            }
        }
    }
    
    /* Carga la información de las 21 etapas de la carrera desde el archivo en formato CSV (etapas.csv) */
    /* Requiere control de excepciones y finally */
    public function cargarCSV(): string
    {
        $conexion = null;
        $sentencia = null;
        $fichero = null;

        try {
            $ruta = __DIR__ . "/etapas.csv";
            if (!file_exists($ruta)) {
                throw new Exception("No se encuentra el archivo '$ruta'.");
            }

            $conexion = $this->conectarBaseDatos();
            $sentencia = $conexion->prepare($this->leerScriptSQL("insertarEtapa.sql"));

            $fichero = fopen($ruta, "r");
            if ($fichero === false) {
                throw new Exception("No se pudo abrir el archivo '$ruta'.");
            }

            /* Se descarta la línea de cabecera (num;fecha;salida;llegada;distancia;tipo) */
            fgetcsv($fichero, 0, ";", "\"", "\\");

            $insertadas = 0;

            /* Se recorre el fichero línea a línea insertando cada etapa */
            while (($linea = fgetcsv($fichero, 0, ";", "\"", "\\")) !== false) {
                if ($linea === [null] || count($linea) < 5) {
                    continue; /* Línea vacía o incompleta */
                }

                $etapa = (int) $linea[0];
                $fecha = trim($linea[1]);
                $salida = trim($linea[2]);
                $llegada = trim($linea[3]);
                $kilometros = (float) str_replace(["km", ","], ["", "."], $linea[4]); /* "9.4 km" -> 9.4 */

                $sentencia->bind_param("isssd", $etapa, $fecha, $salida, $llegada, $kilometros);
                $sentencia->execute();
                $insertadas++;
            }

            return "Se han cargado $insertadas etapas desde '" . basename($ruta) . "'.";
        } catch (Exception $e) {
            return "Error al cargar las etapas (CSV): " . $e->getMessage();
        } finally {
            if (is_resource($fichero)) {
                fclose($fichero);
            }
            if ($sentencia instanceof mysqli_stmt) {
                $sentencia->close();
            }
            if ($conexion !== null) {
                $conexion->close();
            }
        }
    }

    /* Carga los equipos y sus corredores desde el archivo en formato JSON (lavuelta.json) */
    /* Requiere control de excepciones y finally */
    public function cargarJSON(): string
    {
        $conexion = null;
        $sentenciaEquipo = null;
        $sentenciaCorredor = null;

        try {
            $ruta = __DIR__ . "/../js/lavuelta.json";
            if (!file_exists($ruta)) {
                throw new Exception("No se encuentra el archivo '$ruta'.");
            }

            $contenido = file_get_contents($ruta);
            if ($contenido === false) {
                throw new Exception("No se pudo leer el archivo '$ruta'.");
            }

            /* true -> se obtienen arrays asociativos; JSON_THROW_ON_ERROR -> lanza JsonException si el JSON es incorrecto */
            $datos = json_decode($contenido, true, 512, JSON_THROW_ON_ERROR);
            if (!isset($datos["equipos"]) || !is_array($datos["equipos"])) {
                throw new Exception("El archivo '$ruta' no contiene la lista de equipos.");
            }

            $conexion = $this->conectarBaseDatos();
            $sentenciaEquipo = $conexion->prepare($this->leerScriptSQL("insertarEquipo.sql"));
            $sentenciaCorredor = $conexion->prepare($this->leerScriptSQL("insertarCorredor.sql"));

            /* Se insertan todos los equipos y corredores o ninguno */
            $conexion->begin_transaction();

            $numEquipos = 0;
            $numCorredores = 0;

            foreach ($datos["equipos"] as $equipo) {
                /* El JSON no tiene identificador numérico de equipo: se usa su orden (1, 2, 3...) */
                $idEquipo = $numEquipos + 1;
                $codigoUci = $equipo["codigo_uci"];
                $nombreEquipo = $equipo["nombre"];

                $sentenciaEquipo->bind_param("iss", $idEquipo, $codigoUci, $nombreEquipo);
                $sentenciaEquipo->execute();
                $numEquipos++;

                foreach ($equipo["corredores"] as $corredor) {
                    $dorsal = (int) $corredor["dorsal"];
                    $nombreCorredor = trim($corredor["nombre"] . " " . $corredor["apellidos"]);
                    $nacionalidad = $corredor["nacionalidad_codigo"]; /* Código de 3 letras (CHAR(3)) */

                    $sentenciaCorredor->bind_param("issi", $dorsal, $nombreCorredor, $nacionalidad, $idEquipo);
                    $sentenciaCorredor->execute();
                    $numCorredores++;
                }
            }

            $conexion->commit();

            return "Se han cargado $numEquipos equipos y $numCorredores corredores desde '" . basename($ruta) . "'.";
        } catch (Exception $e) {
            if ($conexion !== null) {
                $conexion->rollback();
            }
            return "Error al cargar equipos y corredores (JSON): " . $e->getMessage();
        } finally {
            if ($sentenciaEquipo instanceof mysqli_stmt) {
                $sentenciaEquipo->close();
            }
            if ($sentenciaCorredor instanceof mysqli_stmt) {
                $sentenciaCorredor->close();
            }
            if ($conexion !== null) {
                $conexion->close();
            }
        }
    }

    /* Carga los abandonos de la carrera desde el archivo en formato XML (abandonos.xml) */
    /* Requiere control de excepciones y finally */
    public function cargarXML(): string
    {
        $conexion = null;
        $sentencia = null;

        try {
            $ruta = __DIR__ . "/abandonos.xml";
            if (!file_exists($ruta)) {
                throw new Exception("No se encuentra el archivo '$ruta'.");
            }

            $contenido = file_get_contents($ruta);
            if ($contenido === false) {
                throw new Exception("No se pudo leer el archivo '$ruta'.");
            }

            /* SimpleXMLElement lanza una excepción si el XML no está bien formado */
            $xml = new SimpleXMLElement($contenido);

            $conexion = $this->conectarBaseDatos();
            $sentencia = $conexion->prepare($this->leerScriptSQL("insertarAbandono.sql"));

            /* Se insertan todos los abandonos o ninguno */
            $conexion->begin_transaction();

            $insertados = 0;

            /* Estructura: <abandonos><etapa numero="N"><abandono dorsal="D">motivo</abandono></etapa></abandonos> */
            foreach ($xml->etapa as $etapa) {
                $numEtapa = (int) $etapa["numero"];

                foreach ($etapa->abandono as $abandono) {
                    $dorsal = (int) $abandono["dorsal"];
                    $motivo = trim((string) $abandono);

                    $sentencia->bind_param("iis", $dorsal, $numEtapa, $motivo);
                    $sentencia->execute();
                    $insertados++;
                }
            }

            $conexion->commit();

            return "Se han cargado $insertados abandonos desde '" . basename($ruta) . "'.";
        } catch (Exception $e) {
            if ($conexion !== null) {
                $conexion->rollback();
            }
            return "Error al cargar los abandonos (XML): " . $e->getMessage();
        } finally {
            if ($sentencia instanceof mysqli_stmt) {
                $sentencia->close();
            }
            if ($conexion !== null) {
                $conexion->close();
            }
        }
    }

    /* Obtiene los corredores clasificados en una etapa concreta */
    /* Llama al scraper para obtener los corredores clasificados en una etapa concreta */
    /* Para la etapa 21 los datos se leen de etapa21.csv */
    /* Requiere control de excepciones y finally en la lectura del fichero csv */
    private function descargarDatosEtapa(int $numEtapa): array
    {
        if ($numEtapa === 21) {
            /* Lee la información de la etapa 21 desde el fichero etapa21.csv y la devuelve */
            $ruta = __DIR__ . "/etapa21.csv";
            $fichero = null;
            $corredores = [];

            try {
                if (!file_exists($ruta)) {
                    throw new Exception("No se encuentra el archivo '$ruta'.");
                }

                $fichero = fopen($ruta, "r");
                if ($fichero === false) {
                    throw new Exception("No se pudo abrir el archivo '$ruta'.");
                }

                /* Se descarta la cabecera (Puesto;Corredor;Dorsal;Equipo;Tiempo;Diferencia;Bonificacion;Penalizacion) */
                fgetcsv($fichero, 0, ";", "\"", "\\");

                while (($linea = fgetcsv($fichero, 0, ";", "\"", "\\")) !== false) {
                    if ($linea === [null] || count($linea) < 8) {
                        continue; /* Línea vacía o incompleta */
                    }
                    /* Mismo orden de columnas que el constructor de Corredor */
                    $corredores[] = new Corredor(...array_map('trim', array_slice($linea, 0, 8)));
                }

                return $corredores;
            } catch (Exception $e) {
                throw new Exception("Error al leer la etapa 21 ($ruta): " . $e->getMessage());
            } finally {
                if (is_resource($fichero)) {
                    fclose($fichero);
                }
            }
        }

        /* Procesa la información de la etapa desde ScraperVuelta y la devuelve */
        $scraper = new ScraperVuelta($this->urlBaseEtapa . $numEtapa);
        return $scraper->procesar();
    }
    
    /* Vacía las clasificaciones previas y carga desde la etapa 1 hasta la etapa indicada utilizando el método descargarDatosEtapa */
    /* Se configura el tiempo limite con set_time_limit para evitar el limite de tiempo de PHP para operaciones largas */
    public function obtenerClasificacionEtapas(int $etapa): string
    {
        $conexion = null;
        $sentencia = null;

        /* Descargar varias etapas puede superar los 30 s por defecto de PHP */
        set_time_limit(600);

        try {
            if ($etapa < 1 || $etapa > 21) {
                throw new Exception("El número de etapa debe estar entre 1 y 21.");
            }

            $conexion = $this->conectarBaseDatos();

            /* Se vacían las clasificaciones de cargas anteriores */
            $conexion->query($this->leerScriptSQL("vaciarClasificacionEtapa.sql"));

            $sentencia = $conexion->prepare($this->leerScriptSQL("insertarClasificacionEtapa.sql"));

            $conexion->begin_transaction();

            $insertados = 0;

            for ($numEtapa = 1; $numEtapa <= $etapa; $numEtapa++) {
                $corredores = $this->descargarDatosEtapa($numEtapa);

                foreach ($corredores as $corredor) {
                    /* Se descartan filas sin datos (dorsal 0) o sin posición numérica */
                    if (!ctype_digit($corredor->dorsal) || !ctype_digit($corredor->puesto)
                        || (int) $corredor->dorsal === 0) {
                        continue;
                    }

                    $dorsal = (int) $corredor->dorsal;
                    $posicion = (int) $corredor->puesto;
                    $tiempo = $this->tiempoEnSegundos($corredor->tiempo);
                    $bonificacion = $this->tiempoEnSegundos($corredor->bonificacion);
                    $penalizacion = $this->tiempoEnSegundos($corredor->penalizacion);

                    $sentencia->bind_param("iiiiii", $numEtapa, $dorsal, $posicion, $tiempo, $bonificacion, $penalizacion);
                    $sentencia->execute();
                    $insertados++;
                }
            }

            $conexion->commit();

            return "Se han cargado $insertados resultados de las etapas 1 a $etapa.";
        } catch (Exception $e) {
            if ($conexion !== null) {
                $conexion->rollback();
            }
            return "Error al obtener las clasificaciones: " . $e->getMessage();
        } finally {
            if ($sentencia instanceof mysqli_stmt) {
                $sentencia->close();
            }
            if ($conexion !== null) {
                $conexion->close();
            }
        }
    }
    
    /* Método que abre una única conexión, detecta cual es la última etapa y devuelve todos los datos de las clasificaciones */
    /* Requiere control de excepciones y finally */
    public function obtenerDatosClasificaciones(): array
    {
        $datos = [
            'etapaActual' => 0,
            'infoEtapa'   => '',
            'etapa'       => [],
            'general'     => [],
            'equipos'     => []
        ];

        $conexion = null;
        $resultado = null;

        try {
            $conexion = $this->conectarBaseDatos();

            /* Última etapa con clasificaciones cargadas (la etapa asignada) */
            $resultado = $conexion->query($this->leerScriptSQL("consultarUltimaEtapa.sql"));
            $fila = $resultado->fetch_assoc();
            $etapa = (int) ($fila['ultima'] ?? 0);

            if ($etapa === 0) {
                return $datos;    /* No hay clasificaciones cargadas */
            }

            $datos['etapaActual'] = $etapa;
            $datos['infoEtapa']   = $this->obtenerInfoEtapa($conexion, $etapa);
            $datos['etapa']       = $this->obtenerClasificacionEtapaIndividual($conexion, $etapa);
            $datos['general']     = $this->obtenerClasificacionGeneral($conexion, $etapa);
            $datos['equipos']     = $this->obtenerClasificacionEquipos($conexion, $etapa);

            return $datos;
        } catch (Exception $e) {
            /* El controlador captura la excepción y muestra el aviso en la vista */
            throw new Exception("Error al consultar las clasificaciones: " . $e->getMessage());
        } finally {
            if ($resultado instanceof mysqli_result) {
                $resultado->free();
            }
            if ($conexion !== null) {
                $conexion->close();
            }
        }
    }

    /* Devuelve el texto ("Salida > Llegada - dd/mm/aaaa") de una etapa concreta */
    private function obtenerInfoEtapa(mysqli $conexion, int $etapa): string
    {
        $sentencia = $conexion->prepare($this->leerScriptSQL("consultarInfoEtapa.sql"));

        try {
            $sentencia->bind_param("i", $etapa);
            $sentencia->execute();
            $fila = $sentencia->get_result()->fetch_assoc();

            if ($fila === null) {
                return "";
            }

            /* La fecha se guarda como DATE (aaaa-mm-dd) y se muestra como dd/mm/aaaa */
            $fecha = DateTime::createFromFormat('Y-m-d', $fila['fecha'])->format('d/m/Y');

            return $fila['salida'] . " > " . $fila['llegada'] . " – " . $fecha;
        } finally {
            $sentencia->close();
        }
    }

    /* Clasificación individual de una etapa concreta */
    private function obtenerClasificacionEtapaIndividual(mysqli $conexion, int $etapa): array
    {
        $sentencia = $conexion->prepare($this->leerScriptSQL("consultarClasificacionEtapa.sql"));

        try {
            $sentencia->bind_param("i", $etapa);
            $sentencia->execute();
            $resultado = $sentencia->get_result();

            $clasificacion = [];
            while ($fila = $resultado->fetch_assoc()) {
                $clasificacion[] = [
                    'posicion'     => (int) $fila['posicion'],
                    'dorsal'       => (int) $fila['dorsal'],
                    'ciclista'     => $fila['ciclista'],
                    'nacionalidad' => $fila['nacionalidad'],
                    'equipo'       => $fila['equipo'],
                    'tiempo'       => $fila['tiempo']
                ];
            }

            return $clasificacion;
        } finally {
            $sentencia->close();
        }
    }

    /* Clasificación general individual acumulada hasta $hastaEtapa */
    /* El tiempo de cada corredor ya incluye bonificaciones y penalizaciones (ver la consulta SQL) */
    private function obtenerClasificacionGeneral(mysqli $conexion, int $hastaEtapa): array
    {
        $sentencia = $conexion->prepare($this->leerScriptSQL("consultarClasificacionGeneral.sql"));

        try {
            /* La consulta tiene dos parámetros: etapas consideradas y abandonos hasta esa etapa */
            $sentencia->bind_param("ii", $hastaEtapa, $hastaEtapa);
            $sentencia->execute();
            $resultado = $sentencia->get_result();

            $clasificacion = [];
            $posicion = 1;
            while ($fila = $resultado->fetch_assoc()) {
                $clasificacion[] = [
                    'posicion'     => $posicion++,
                    'dorsal'       => (int) $fila['dorsal'],
                    'ciclista'     => $fila['ciclista'],
                    'nacionalidad' => $fila['nacionalidad'],
                    'equipo'       => $fila['equipo'],
                    'tiempo'       => $this->formatearTiempo((int) $fila['total_segundos'])
                ];
            }

            return $clasificacion;
        } finally {
            $sentencia->close();
        }
    }

    /* Clasificación general por equipos hasta $hastaEtapa (suma de los 3 mejores tiempos por etapa) */
    private function obtenerClasificacionEquipos(mysqli $conexion, int $hastaEtapa): array
    {
        $sentencia = $conexion->prepare($this->leerScriptSQL("consultarClasificacionEquipos.sql"));

        try {
            $sentencia->bind_param("i", $hastaEtapa);
            $sentencia->execute();
            $resultado = $sentencia->get_result();

            /* 1) Se agrupan los tiempos por etapa y equipo (la consulta ya los ordena de menor a mayor) */
            $tiemposPorEtapa = [];
            $equipos = [];
            while ($fila = $resultado->fetch_assoc()) {
                $id = (int) $fila['id_equipo'];
                $tiemposPorEtapa[(int) $fila['etapa']][$id][] = (int) $fila['tiempo_segundos'];
                $equipos[$id] = ['codigo_uci' => $fila['codigo_uci'], 'equipo' => $fila['equipo']];
            }

            /* 2) En cada etapa se suman los 3 mejores tiempos de cada equipo.
                  Un equipo que en alguna etapa no tenga 3 corredores clasificados queda fuera */
            $totales = array_fill_keys(array_keys($equipos), 0);
            foreach ($tiemposPorEtapa as $tiemposEquipos) {
                foreach (array_keys($totales) as $id) {
                    $tiempos = $tiemposEquipos[$id] ?? [];
                    if (count($tiempos) < 3) {
                        unset($totales[$id]);
                        continue;
                    }
                    $totales[$id] += array_sum(array_slice($tiempos, 0, 3));
                }
            }

            /* 3) El tiempo final del equipo es la suma de sus tiempos de todas las etapas */
            asort($totales);

            $clasificacion = [];
            $posicion = 1;
            foreach ($totales as $id => $segundos) {
                $clasificacion[] = [
                    'posicion'   => $posicion++,
                    'codigo_uci' => $equipos[$id]['codigo_uci'],
                    'equipo'     => $equipos[$id]['equipo'],
                    'tiempo'     => $this->formatearTiempo($segundos)
                ];
            }

            return $clasificacion;
        } finally {
            $sentencia->close();
        }
    }

    /* Convierte segundos al formato h:mm:ss (las horas pueden superar 24) */
    private function formatearTiempo(int $segundos): string
    {
        return sprintf('%d:%02d:%02d', intdiv($segundos, 3600), intdiv($segundos % 3600, 60), $segundos % 60);
    }

    /* Convierte cadenas de tiempo ("04h 58' 01''", "B : 10''") a segundos enteros */
    private function tiempoEnSegundos(string $tiempo): int
    {
        $limpio = trim(str_replace(['B :', 'P :', '+', 'h', "''", "'"], ' ', $tiempo));

        if ($limpio === '' || $limpio === '-') {
            return 0;
        }

        $partes = array_map('intval', preg_split('/\s+/', $limpio));

        if (count($partes) === 3) {
            return ($partes[0] * 3600) + ($partes[1] * 60) + $partes[2];
        }
        if (count($partes) === 2) {
            return ($partes[0] * 60) + $partes[1];
        }

        return $partes[0] ?? 0;
    }

} // Fin de la clase GestorBaseDatos
