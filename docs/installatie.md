# SkillsMap Studio installeren

SkillsMap Studio is een statische website: een map met bestanden die alles in de browser van de bezoeker doet. Er is geen
database, geen server-programma van de app, geen account en niets om te bewaren op de server. Kies een van deze wegen:

| Wat je wilt | Zie |
|---|---|
| Op je eigen computer proberen of eraan ontwikkelen | [Lokaal draaien](#lokaal-draaien) |
| Op een server met Docker | [Docker](#docker) |
| Op TrueNAS, met een testversie naast de publieke | [TrueNAS](#truenas-met-een-testversie) |
| Op een webserver die je al hebt | [Eigen webserver](#eigen-webserver) |

**HTTPS is verplicht** zodra anderen de app via een netwerk openen. De app gebruikt functies die een browser alleen geeft
aan een beveiligde pagina: `https://` of `http://localhost`. Via `http://` en een ander adres werkt de app niet: het
startscherm legt dat dan uit.

Automatisch bewaard werk hoort bij het adres van de site. Verander je later het adres, dan zien bezoekers dat werk niet
meer. Hun opgeslagen bestanden blijven bruikbaar.

## Lokaal draaien

Nodig: Git en Node.js 24, versie 24.11 of hoger. Met een andere versie stopt `npm ci` met een foutmelding.

```bash
git clone https://github.com/Timvandervoord/skillsmapstudio.git
cd skillsmapstudio
npm ci
npm run dev
```

Open het adres dat verschijnt. Stoppen doe je met Ctrl+C. Wil je de echte build bekijken:

```bash
npm run build
npm run preview
```

`npm run build` zet de site in de map `dist/`.

## Docker

Nodig: Git en Docker met Compose.

```bash
git clone https://github.com/Timvandervoord/skillsmapstudio.git
cd skillsmapstudio
docker compose up -d --build
```

De app staat nu op <http://localhost:8080>. Het bouwen gebeurt in de container; Node.js hoef je niet te installeren.

Wat [`compose.yaml`](../compose.yaml) doet:

- De poort is alleen bereikbaar vanaf de server zelf (`127.0.0.1`). Zet er een proxy met HTTPS voor, zie
  [Achter een reverse proxy](#achter-een-reverse-proxy).
- De container draait als gewone gebruiker, met een alleen-lezen bestandssysteem, zonder extra rechten en zonder volume.
- Is poort 8080 bezet, verander dan het linker getal in `ports`, bijvoorbeeld `'127.0.0.1:8090:8080'`.
- Staat de proxy op een andere computer, vervang dan `127.0.0.1` door het adres van deze server, bijvoorbeeld
  `'192.0.2.10:8080:8080'`. Scherm die poort af, zodat alleen de proxy erbij kan.

Controleren en stoppen:

```bash
docker compose ps
docker compose logs
docker compose down
```

`docker compose ps` meldt na enkele seconden `healthy`.

Wil je de image grondiger controleren (alle headers, gebruiker en bestandssysteem), dan kan dat met het script uit de
repository. Het start een eigen tijdelijke container en ruimt die weer op.

```bash
scripts/check-image.sh skillsmapstudio
```

## TrueNAS met een testversie

Met [`scripts/deploy.sh`](../scripts/deploy.sh) bouw je de nieuwste versie van GitHub eerst als testversie. Is die goed, dan
maak je precies dat image publiek, zonder opnieuw te bouwen. Nodig: TrueNAS met Docker-apps, en een shell met `sudo`.

| | Image | App en container | Poort in het voorbeeld |
|---|---|---|---|
| Test | `skillsmapstudio:test` | `skillsmap-studio-test` | 8081 |
| Publiek | `skillsmapstudio:latest` | `skillsmap-studio` | 8080 |

**Eerste keer**

1. Haal de code op en bouw de testversie. Zet de map op een plek waar alleen beheerders mogen schrijven, en deel hem niet via
   het netwerk: het script draait met `sudo`. Het meldt dat de app nog niet bestaat; dat klopt.

   ```bash
   sudo git clone https://github.com/Timvandervoord/skillsmapstudio.git
   cd skillsmapstudio
   sudo scripts/deploy.sh test
   ```

2. Maak in TrueNAS onder **Apps > Discover Apps > Custom App** via YAML de app `skillsmap-studio-test`. De `container_name` moet
   gelijk zijn aan de naam van de app, want daaraan herkent het script de container.

   ```yaml
   services:
     skillsmapstudio:
       image: skillsmapstudio:test
       container_name: skillsmap-studio-test
       restart: unless-stopped
       ports:
         - '8081:8080'
       read_only: true
       cap_drop: [ALL]
       security_opt:
         - no-new-privileges:true
   ```

3. Draait de testapp, maak dan het publieke image:

   ```bash
   sudo scripts/deploy.sh public
   ```

4. Maak op dezelfde manier de app `skillsmap-studio`, met `image: skillsmapstudio:latest`, `container_name: skillsmap-studio`
   en poort `'8080:8080'`.
5. Geef elk een eigen adres met HTTPS, zie [Achter een reverse proxy](#achter-een-reverse-proxy). Scherm de poorten af, zodat
   alleen de proxy erbij kan.

**Bijwerken**

```bash
sudo scripts/deploy.sh test      # nieuwste main van GitHub, alleen naar de testversie
sudo scripts/deploy.sh public    # de geteste versie publiek maken
```

Met `sudo scripts/deploy.sh test <branch>` test je een andere branch. `public` maakt publiek wat op dat moment de testversie
is, dus ook zo'n branch, en weigert als de testapp niet gezond draait.

**Bekijken en teruggaan**

```bash
sudo scripts/deploy.sh status            # welke commit draait waar
sudo scripts/deploy.sh rollback public   # terug naar het vorige image
```

Van test en publiek blijft elk één vorig image bewaard: het laatste dat goed draaide. Het script gooit niets weg wat alleen in de
map op de server staat; zit dat in de weg, dan stopt het.

## Eigen webserver

Je hebt de inhoud van de map met de site nodig. Haal die op een van deze twee manieren.

**Uit een release.** Download van <https://github.com/Timvandervoord/skillsmapstudio/releases> de zip en het bestand
`.sha256` van dezelfde versie, zet ze in dezelfde map en controleer de zip:

```bash
sha256sum -c skillsmapstudio-v1.0.0.zip.sha256   # op een Mac: shasum -a 256 -c ...
unzip skillsmapstudio-v1.0.0.zip -d skillsmapstudio
```

**Zelf bouwen.**

```bash
npm ci
npm run build
```

De site staat dan in `dist/`.

Kopieer alle bestanden naar de map van je website, in de voorbeelden hieronder `/var/www/skillsmapstudio`. De site mag
ook in een submap staan.

### Headers

De server moet deze headers meesturen. De pagina's bevatten dezelfde regels al als meta-tag, maar `frame-ancestors`,
die verbiedt de app in een frame te tonen, werkt alleen als header.

| Header | Waarom |
|---|---|
| `Content-Security-Policy` | De pagina mag alleen haar eigen scripts, stijlen en lettertypen laden en kan niets versturen (`connect-src 'none'`). |
| `X-Content-Type-Options: nosniff` | De browser raadt niet zelf het type van een bestand. |
| `Referrer-Policy: no-referrer` | Een link naar buiten vertelt niet waar de bezoeker vandaan komt. |
| `Permissions-Policy` | Camera, microfoon, locatie en dergelijke staan uit; de app gebruikt ze niet. |
| `Cache-Control: no-cache` | De browser vraagt elke keer of een pagina is veranderd, zodat niemand na een update een oude pagina houdt. |
| `Cache-Control: public, max-age=31536000, immutable` | Alleen voor `/assets/`: die bestandsnamen veranderen mee met de inhoud. |

De precieze waarden staan in de [`Caddyfile`](../Caddyfile) en in de voorbeelden hieronder. Gebruik voor HTTPS je eigen
certificaat; de paden hieronder zijn verzonnen. Staat de site in een submap, pas dan de paden `/` en `/assets/` aan.

### Nginx

Maak `/etc/nginx/snippets/skillsmapstudio-headers.conf`:

```nginx
add_header Content-Security-Policy "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; font-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" always;
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "no-referrer" always;
add_header Permissions-Policy "accelerometer=(), autoplay=(), bluetooth=(), camera=(), clipboard-read=(), clipboard-write=(), display-capture=(), encrypted-media=(), fullscreen=(), geolocation=(), gyroscope=(), hid=(), idle-detection=(), local-fonts=(), magnetometer=(), microphone=(), midi=(), payment=(), picture-in-picture=(), publickey-credentials-create=(), publickey-credentials-get=(), screen-wake-lock=(), serial=(), usb=(), xr-spatial-tracking=()" always;
add_header Strict-Transport-Security "max-age=31536000" always;
```

En de site. Nginx neemt `add_header` niet over in een `location` die zelf `add_header` heeft, daarom staat de `include`
in beide.

```nginx
server {
    listen 443 ssl;
    server_name mapping.example.org;
    ssl_certificate     /etc/ssl/certs/mapping.example.org.pem;
    ssl_certificate_key /etc/ssl/private/mapping.example.org.key;
    server_tokens off;

    root /var/www/skillsmapstudio;
    index index.html;

    location / {
        include snippets/skillsmapstudio-headers.conf;
        add_header Cache-Control "no-cache" always;
        try_files $uri $uri/ =404;
    }

    location /assets/ {
        include snippets/skillsmapstudio-headers.conf;
        add_header Cache-Control "public, max-age=31536000, immutable";
        try_files $uri =404;
    }
}
```

Controleer en herlaad met `nginx -t` en `nginx -s reload`.

### Apache

Nodig: de modules `ssl` en `headers` (op Debian: `a2enmod ssl headers`).

```apache
<VirtualHost *:443>
    ServerName mapping.example.org
    SSLEngine on
    SSLCertificateFile    /etc/ssl/certs/mapping.example.org.pem
    SSLCertificateKeyFile /etc/ssl/private/mapping.example.org.key

    DocumentRoot /var/www/skillsmapstudio
    <Directory /var/www/skillsmapstudio>
        Options -Indexes
        AllowOverride None
        Require all granted
    </Directory>

    Header always set Content-Security-Policy "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; font-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
    Header always set X-Content-Type-Options "nosniff"
    Header always set Referrer-Policy "no-referrer"
    Header always set Permissions-Policy "accelerometer=(), autoplay=(), bluetooth=(), camera=(), clipboard-read=(), clipboard-write=(), display-capture=(), encrypted-media=(), fullscreen=(), geolocation=(), gyroscope=(), hid=(), idle-detection=(), local-fonts=(), magnetometer=(), microphone=(), midi=(), payment=(), picture-in-picture=(), publickey-credentials-create=(), publickey-credentials-get=(), screen-wake-lock=(), serial=(), usb=(), xr-spatial-tracking=()"
    Header always set Strict-Transport-Security "max-age=31536000"
    Header always set Cache-Control "no-cache"
    <LocationMatch "^/assets/">
        Header always set Cache-Control "public, max-age=31536000, immutable" "expr=%{REQUEST_STATUS} -lt 400"
    </LocationMatch>
</VirtualHost>
```

Controleer met `apachectl configtest` en herlaad daarna Apache.

## Achter een reverse proxy

Bij Docker regelt de proxy HTTPS (en eventueel HSTS, `Strict-Transport-Security`). **Zet de andere headers niet
opnieuw.** De container stuurt ze al mee; een tweede `Content-Security-Policy` of `Cache-Control` van de proxy komt
erbij en kan de app breken of oude pagina's in de cache houden. Let ook op headers die in het algemene blok van je proxy
staan.

Nginx:

```nginx
server {
    listen 443 ssl;
    server_name mapping.example.org;
    ssl_certificate     /etc/ssl/certs/mapping.example.org.pem;
    ssl_certificate_key /etc/ssl/private/mapping.example.org.key;
    add_header Strict-Transport-Security "max-age=31536000" always;

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
    }
}
```

Apache (modules `ssl`, `headers`, `proxy` en `proxy_http`):

```apache
<VirtualHost *:443>
    ServerName mapping.example.org
    SSLEngine on
    SSLCertificateFile    /etc/ssl/certs/mapping.example.org.pem
    SSLCertificateKeyFile /etc/ssl/private/mapping.example.org.key
    Header always set Strict-Transport-Security "max-age=31536000"

    ProxyPreserveHost On
    ProxyPass / http://127.0.0.1:8080/
    ProxyPassReverse / http://127.0.0.1:8080/
</VirtualHost>
```

Staat de proxy op een andere computer, vul dan in plaats van `127.0.0.1` het adres van de server met de container in.

## Controleren of het werkt

```bash
curl -sI https://mapping.example.org/
```

Je ziet status `200` en elk van deze headers precies één keer: `Content-Security-Policy`, `X-Content-Type-Options`,
`Referrer-Policy`, `Permissions-Policy` en `Cache-Control: no-cache`. Dit telt de regels van het beleid; het antwoord is
`1`:

```bash
curl -sI https://mapping.example.org/ | grep -ci '^content-security-policy:'
```

Controleer ook een bestand uit `/assets/` (moet `immutable` hebben) en een adres dat niet bestaat (status `404`):

```bash
script=$(curl -s https://mapping.example.org/ | grep -o 'assets/[^"]*\.js')
curl -sI "https://mapping.example.org/$script" | grep -i '^cache-control'
curl -sI https://mapping.example.org/bestaat-niet | head -n 1
```

Open daarna de site in de browser, maak een nieuwe mapping en open de handleiding via **Menu**. Test lokaal met
`http://localhost:8080`.

## Bijwerken en teruggaan

Bezoekers krijgen na een update de nieuwe versie zodra zij de pagina opnieuw laden.

### Docker

1. Bewaar de huidige image onder een eigen tag en noteer het id van de container:

   ```bash
   docker image tag skillsmapstudio:latest skillsmapstudio:vorige
   docker compose ps -q
   ```

2. Haal de nieuwe code op en bouw opnieuw:

   ```bash
   git pull
   docker compose up -d --build
   ```

3. Controleer dat de container echt is vervangen: `docker compose ps -q` geeft een ander id dan in stap 1. Met alleen
   `docker restart` blijft een container zijn oude image gebruiken.

Heb je `compose.yaml` aangepast en weigert `git pull`, gebruik dan `git stash`, `git pull` en `git stash pop`.

**Teruggaan** naar de vorige image, zonder te bouwen:

```bash
docker image tag skillsmapstudio:vorige skillsmapstudio:latest
docker compose up -d --no-build
```

Controleer welke image de container gebruikt; de twee regels geven hetzelfde:

```bash
docker inspect --format '{{.Image}}' "$(docker compose ps -q)"
docker image inspect --format '{{.Id}}' skillsmapstudio:vorige
```

Bij de volgende `docker compose up -d --build` wordt weer de code gebouwd die in de map staat. Zet die dus ook terug op
de versie die je wilt, met `git checkout` en de tag van die versie.

### Eigen webserver

Zet elke versie in een eigen map, bijvoorbeeld `/var/www/skillsmapstudio-v1.0.0`, en maak
`/var/www/skillsmapstudio` vanaf de eerste keer een symbolische link naar die map (geen gewone map). Bijwerken en
teruggaan is dan de link omzetten:

```bash
ln -sfn /var/www/skillsmapstudio-v1.0.0 /var/www/skillsmapstudio
```

Kopieer niet over een bestaande map heen: oude bestanden blijven dan staan.

### Bestanden van gebruikers

Een oudere versie van de app kan een bestand van een nieuwere versie niet altijd openen, zie
[bestandsformaat.md](bestandsformaat.md#versies). In versie 1.0 is dat nog niet aan de orde.
