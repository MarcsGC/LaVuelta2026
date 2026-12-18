<?php
declare(strict_types=1);

require_once 'controladorAdmin.php';

$controlador = new ControladorAdmin();
$contenidoMain = $controlador->obtenerContenidoMain();
?>
<!DOCTYPE HTML>

<html lang="es">

<head>
    <!-- Datos que describen el documento -->
    <meta charset="UTF-8" />
    <title>LaVuelta2026: Administración</title>

    <meta name="author" content="Marcos García" />
    <meta name="description" content="Administración de la base de datos del proyecto LaVuelta2026" />

    <meta name="viewport" content="width=device-width, initial-scale=1.0" />

    <!--Enlace a las hojas de estilo-->
    <link rel="stylesheet" type="text/css" href="../estilo/estilo.css" />
    <link rel="stylesheet" type="text/css" href="../estilo/layout.css" />

    <link rel="icon" href="../multimedia/favicon.ico" />
    <script src="../js/menu.js" defer></script>
    <script src="../js/buscador.js" defer></script>
</head>

<body>
    <header>

        <a href="../index.html" title="Página de inicio">
            <h1>
                LaVuelta2026
            </h1>
        </a>
        <button type="button" aria-label="Abrir menú de navegación" aria-expanded="false">☰</button>
        <nav>
            <a href="../index.html" title="Página de inicio">
                Inicio
            </a>
            <a href="../ciclista.html" title="Página de ciclista">
                Ciclista
            </a>
            <a href="../equipo.html" title="Página de equipo">
                Equipo
            </a>
            <a href="../etapa.html" title="Página de etapa">
                Etapa
            </a>
            <a href="../meteorologia.html" title="Página de meteorologia">
                Meteorologia
            </a>
            <a href="../clasificaciones.php" title="Página de clasificaciones">
                Clasificaciones
            </a>
            <a href="../juegos.html" title="Página de juegos">
                Juegos
            </a>
            <a href="../ayuda.html" title="Página de ayuda">
                Ayuda
            </a>
        </nav>
    </header>

    <!-- Herramientas -->
    <div>
        <search aria-label="Buscador">
            <label for="busqueda"><img src="../multimedia/buscador.png" alt="icono lupa" /></label>
            <input type="search" id="busqueda" aria-label="Buscar" placeholder="Buscar…" />
        </search>
        <a href="admin.php" title="Acceso a la zona de administración" aria-current="page">
            <img src="../multimedia/admin.png" alt="icono admin" width="16" height="16" />
            Admin
        </a>
    </div>

    <nav aria-label="migas">
        <ol>
            <li>
                <a href="../index.html" title="Página de inicio">
                    Inicio
                </a>
            </li>
            <li>>></li>
            <li aria-current="page">Admin</li>
        </ol>
    </nav>

    <main>
        <?= $contenidoMain ?>
    </main>

    <footer>
        <p>Marcos García Cabrero</p>
        <address>
            <a href="mailto:UO308507@uniovi.es">UO308507@uniovi.es</a>
        </address>
    </footer>
</body>

</html>
