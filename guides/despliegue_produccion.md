# Guía de despliegue de Yvira (API y web)

El servidor baja el código del GitLab de la UNL y un script hace el resto: instala lo que falte, compila, actualiza la base y publica. No hay que instalar ni configurar nada a mano en la VM.

```
Tu PC  ──git push + tag──►  GitLab de la UNL  ──app_actualiza──►  VM
```

## Entornos

El proxy de la UNL recibe el HTTPS (443), tiene el certificado y reenvía por HTTP a la VM.

| Entorno    | Servicio | Dominio                                  | Puerto en la VM |
|------------|----------|------------------------------------------|-----------------|
| Test       | Web      | `https://test.yvira.fich.unl.edu.ar`     | 80 (nginx)      |
| Test       | API      | `https://api.test.yvira.fich.unl.edu.ar` | 3000 (Nest)     |
| Producción | Web      | `https://yvira.fich.unl.edu.ar`          | 80 (nginx)      |
| Producción | API      | `https://api.yvira.fich.unl.edu.ar`      | 3000 (Nest)     |

La IP de cada VM la pasa Informática de la UNL. Solo se llega con la VPN de la UNL activa.

## Publicar una versión nueva

### 1. Subir el código y crear el tag

El repositorio es `https://servicios.unl.edu.ar/gitlab/externos/yvira` y tiene la API en `api/`, la web en `web/` y los scripts en `deploy/`. Con la VPN activa:

```bash
git add .
git commit -m "Descripción del cambio"
git push origin master
git tag v1.0.1
git push origin v1.0.1
```

Cada versión lleva un tag nuevo, creado desde `master`.

### 2. Actualizar la VM

```bash
ssh -i ~/.ssh/id_ed25519_unl developer@IP_DE_LA_VM
sudo app_actualiza -t v1.0.1
```

Tarda unos 3 minutos y termina así:

```
API (puerto 3000): responde
Web (puerto 80):   responde
Listo: https://test.yvira.fich.unl.edu.ar
```

### 3. Probar desde afuera

Abrir la web en el navegador, iniciar sesión y recargar la página en una pantalla interna. Primero siempre en Test; después, el mismo tag en Producción.

## Primera vez en una VM nueva

1. **Revisar `/etc/entorno.conf`** con `cat /etc/entorno.conf`. `URL` debe tener la dirección del repositorio y `ENTORNO` debe ser `test` o `produccion`. Si algo falta, lo completa Informática de la UNL.
2. **Correr el deploy dos veces** con el mismo tag. La primera usa el script que vino con la VM, que solo baja el código. La segunda usa el nuestro.
3. **Entrar a la web** con el usuario `adm@example.com`. La contraseña se genera al azar en cada VM:
   ```bash
   cat /etc/yvira/admin-inicial.txt
   ```
   Después de entrar, cambiarla desde la lista de usuarios. El archivo no se actualiza: queda con la clave inicial, que ya no sirve.

   > La contraseña `contra` que figura en `seed.sql` sirve solo en desarrollo: en la VM, el script la reemplaza en el primer deploy. Los deploys siguientes no la modifican.

## Qué hace el script

`app_actualiza` baja el tag en `/srv/app` y llama a `deploy/instalar.sh`:

1. Instala Node 24, PostgreSQL 18 y PostGIS, si faltan.
2. Crea el usuario del sistema, las carpetas y la configuración, si no existen.
3. Compila la API.
4. Compila la web con la URL de la API de ese entorno.
5. Crea la base la primera vez. Las siguientes, hace una copia de seguridad.
6. Reinicia la API, que al arrancar aplica las migraciones pendientes.
7. Publica la web en nginx.
8. Verifica que las dos respondan.

## Dónde está cada cosa en la VM

| Ruta | Qué es | ¿Se borra en cada deploy? |
|------|--------|---------------------------|
| `/srv/app` | Código bajado de GitLab | **Sí** |
| `/opt/yvira/api` | API compilada, la que está corriendo | Se reemplaza |
| `/var/www/yvira-web` | Web compilada | Se reemplaza |
| `/etc/yvira/api.env` | Configuración y claves de la API | No |
| `/srv/yvira-datos/uploads` | Fotos de los árboles | No |
| `/var/backups/yvira` | Copias de la base, las últimas 5 | No |

> No guardar nada en `/srv/app`: se pierde en el siguiente deploy.

Las copias de la base quedan en la misma VM. No protegen si se pierde la VM entera, y no incluyen las fotos.

## Cambiar la configuración

La primera vez, el script crea `/etc/yvira/api.env` con claves al azar. Para cambiar algo:

```bash
nano /etc/yvira/api.env
sudo systemctl restart yvira-api
```

- **`PASSWORD_PEPPER` no se puede cambiar:** dejarían de funcionar todas las contraseñas guardadas. Conviene tener una copia de este archivo en un lugar seguro.
- **`BASE_URL`** es la dirección pública de la API, sin barra final. Con ella se arman los links de las fotos.
- **`ALLOWED_ORIGINS`** es la dirección de la web. Si no coincide, el navegador bloquea los pedidos.
- **Para guardar las fotos en S3**, usar `FILE_STORAGE_TYPE=s3` y completar las variables `S3_*`.

La web no tiene `.env` en la VM. La URL de la API se elige en `deploy/instalar.sh` según el entorno.

## Comandos útiles

```bash
sudo systemctl status yvira-api      # ver si la API está corriendo
sudo systemctl restart yvira-api     # reiniciarla
sudo journalctl -u yvira-api -f      # ver los logs en vivo (Ctrl+C para salir)
sudo journalctl -u nginx -n 50       # mensajes del servicio nginx
```

La API, nginx y PostgreSQL arrancan solos cuando se reinicia la VM.

## Si algo falla

| Qué pasa | Qué significa |
|----------|---------------|
| `La variable URL no está definida` | Falta `URL` en `/etc/entorno.conf` |
| `No se pudo bajar del repositorio` | El tag no existe en GitLab, o la VM no tiene acceso al repositorio |
| Falla en los pasos 1 a 5 | La versión anterior sigue funcionando. Corregir, crear otro tag y repetir |
| `la API nueva no arranca` | El script muestra los errores y vuelve solo a la API anterior |
| En la VM responde, pero desde afuera no | El problema está en el proxy de la UNL, no en la aplicación |

Para distinguir el último caso, probar desde la VM:

```bash
curl -I http://localhost:3000/api
curl -I http://localhost/login
```

Para volver a una versión anterior, correr `app_actualiza` con el tag viejo. Eso cambia el código, pero **no deshace las migraciones** de la base.
