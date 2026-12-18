#!/bin/bash
# =====================================================================
#  LaVuelta2026 - Despliegue en una máquina Ubuntu Linux (Azure / Google Cloud)
#  Marcos García Cabrero - UO308507 - Grupo L32
#
#  Instala Apache, PHP y MariaDB, crea el usuario de la base de datos
#  DBUSERSEW / DBPSWDSEW y publica el proyecto como único sitio web.
#
#  Uso (en la máquina virtual, con el proyecto ya copiado a ~/LaVuelta2026):
#      chmod +x despliegue-azure.sh
#      ./despliegue-azure.sh
# =====================================================================

set -e

PROYECTO="$HOME/LaVuelta2026"
WEB="/var/www/html"

if [ ! -f "$PROYECTO/index.html" ]; then
    echo "No encuentro $PROYECTO/index.html. Copia antes el proyecto con scp (ver la documentación)."
    exit 1
fi

echo "== 1. Actualizar la lista de paquetes"
sudo apt-get update

echo "== 2. Instalar Apache (servidor web dedicado)"
sudo apt-get install -y apache2

echo "== 3. Instalar PHP y las extensiones que usa el proyecto"
#  php-mysql: mysqli | php-xml: SimpleXML y DOMDocument (scraper) | php-mbstring: mb_substr
sudo apt-get install -y php libapache2-mod-php php-mysql php-xml php-mbstring

echo "== 4. Instalar MariaDB (compatible con la versión de PHP de Ubuntu)"
sudo apt-get install -y mariadb-server
sudo systemctl enable --now mariadb

echo "== 5. Crear el usuario de la base de datos con todos los permisos"
sudo mariadb <<'SQL'
CREATE USER IF NOT EXISTS 'DBUSERSEW'@'localhost' IDENTIFIED BY 'DBPSWDSEW';
GRANT ALL PRIVILEGES ON *.* TO 'DBUSERSEW'@'localhost' WITH GRANT OPTION;
FLUSH PRIVILEGES;
SQL

echo "== 6. Publicar el proyecto como único sitio web de Apache"
sudo rm -f "$WEB/index.html"
sudo cp -r "$PROYECTO"/. "$WEB"/
sudo chown -R www-data:www-data "$WEB"
sudo find "$WEB" -type d -exec chmod 755 {} \;
sudo find "$WEB" -type f -exec chmod 644 {} \;

echo "== 7. Reiniciar Apache"
sudo systemctl enable apache2
sudo systemctl restart apache2

echo "== 8. Comprobaciones"
php -v | head -1
mariadb --version
php -r 'echo "allow_url_fopen (necesario para el scraper): ", ini_get("allow_url_fopen") ? "On" : "Off", PHP_EOL;'
mariadb -uDBUSERSEW -pDBPSWDSEW -e "SELECT CURRENT_USER() AS usuario_conectado;"
curl -s -o /dev/null -w "Página de inicio por HTTP: %{http_code}\n" http://localhost/index.html

IP=$(curl -s ifconfig.me || true)
echo
echo "Despliegue terminado. Abre en el navegador: http://$IP/"
echo "Recuerda abrir el puerto 80 (HTTP) en las reglas de red de la máquina virtual."
