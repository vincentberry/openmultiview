# OpenMultiview

**Un multiview open source pour les régies vMix.** Presets 16:9, plusieurs écrans,
tally, audio et URL de rappel, gratuitement et sans compte.

[Site public](https://vincentberry.github.io/openmultiview/) ·
[Guide de démarrage](https://vincentberry.github.io/openmultiview/guide.html) · [Español](README.es.md) ·
[English](README.md) · [Licence MIT](LICENSE)

![OpenMultiview](public/assets/social-card.jpg)

vMix fournit les vidéos via ses layers. OpenMultiview compose leur disposition
et ajoute un habillage HTML transparent. Il crée les entrées supplémentaires
quand un écran utilise plusieurs groupes de vidéos, et conserve les IDs des
inputs qui existent déjà. Le layer 10 de chaque entrée principale reste réservé
à la source HTML.

## Démarrer

Sur Windows, [OpenMultiview hors ligne](docs/companion-windows.md) est une application complète avec sa propre fenêtre. Elle embarque tous les composants et fonctionne sans Internet, sans Node.js installé et sans navigateur externe.

Pour lancer depuis les sources : vMix 27 ou ultérieur pour les commandes de layers, Node.js 22 ou
ultérieur, et l’API vMix accessible sur le PC (port 8088 par défaut).

1. Installez [Node.js](https://nodejs.org/en/download) si nécessaire.
2. [Téléchargez le ZIP](https://github.com/vincentberry/openmultiview/archive/refs/heads/main.zip)
   et extrayez-le.
3. Lancez `scripts/start-openmultiview.cmd` et gardez la fenêtre ouverte.
4. Ouvrez `http://127.0.0.1:8090/config.html` ou la configuration du site public.
5. Choisissez l’identifiant du PC, la connexion vMix et le nombre d’écrans, puis
   appliquez un preset.
6. Enregistrez le preset vMix et conservez les URL de rappel.

Vous pouvez aussi lancer `node server.js` dans le dossier du projet. Aucune
installation de dépendances npm n’est nécessaire. Les configurations sont
conservées dans `%LOCALAPPDATA%/multiview-vmix`.

## Déplacer un preset vMix

Dans **Sauvegarde & URL**, sélectionnez **Portable · site en ligne**, cliquez sur
**Mettre à jour les URL vMix** hors antenne, puis enregistrez le preset dans vMix. Chaque
source HTML embarque les réglages de son écran. Sur un autre PC, le preset
peut ainsi charger le site via Internet sans l’application. Pour reprendre
la configuration dans OpenMultiview, cliquez sur **Récupérer depuis vMix**.
En régie sans Internet, conservez **Local · hors ligne** et lancez OpenMultiview
avant vMix. Voir [la procédure de transfert](docs/multiview-configuration.md#déplacer-un-preset-vmix-sur-un-autre-pc).

## Site public, régie locale

Les réglages sont conservés dans votre navigateur et par le compagnon de votre
PC. Le site n’a pas de base centrale de configurations. Le compagnon relie
Chrome et le navigateur intégré à vMix ; autorisez l’accès au réseau local si le
navigateur le demande. Les pages locales restent disponibles en cas de blocage
depuis HTTPS.

Les anciens liens `Inputs`, `Settings` et `MaskSettings` restent acceptés. Une
URL complète transporte sa configuration. Les gros réglages sont placés après
`#` pour éviter « URI Too Long » ; cette partie n’est pas envoyée au serveur.
Conservez le lien entier pour retrouver tous les écrans après redémarrage.
Les paramètres avant `#` peuvent figurer dans les journaux de l’hébergeur.
L’accueil public présente une simulation, pas un retour vidéo réel.

## Documentation et contributions

Dans **Disposition → Le style de cet écran**, choisissez le thème classique ou
le thème OpenMultiview de l’accueil : bandeaux bleu nuit, preview menthe et
programme corail. Chaque écran conserve son thème dans les modèles et les URL.
Les anciens liens gardent leur rendu classique.

Le sélecteur de l’en-tête propose **Français, English et Español** sur le
site et dans la configuration. Le choix est mémorisé dans ce navigateur et
les URL peuvent rappeler la langue via `Lang=en` ou `Lang=es`. Les noms des
sources et leurs IDs vMix sont conservés.

- [Guide complet de configuration](docs/multiview-configuration.md)
- [Hébergement public et référencement](docs/publication.md)
- [Développement et architecture](README.md#development)
- [Contribuer](CONTRIBUTING.md)
- [Signaler une vulnérabilité](SECURITY.md)

Vérification : `npm test`. Construction du site statique : `npm run build`.

Les pages et leurs ressources sont regroupées dans `public/` : `js/` pour les
scripts, `css/` pour les styles, `assets/` pour les images et `vendor/` pour jQuery.
Le serveur conserve les mêmes adresses de pages et les liens de rappel vMix.
`desktop/` contient l’application Windows, `scripts/` les outils de construction,
et `tests/` les tests. `dist/` et `release/` sont des résultats générés, ignorés
par Git. Les dépendances installées avec `npm ci` servent au développement de
l’application Windows ; le serveur local fonctionne sans elles.
Le lanceur depuis les sources est dans `scripts/start-openmultiview.cmd`.
L’hébergement Docker facultatif est regroupé dans `deploy/docker/`.
L’exécutable Windows et GitHub Pages fonctionnent sans ces outils.

Projet communautaire distribué sous [licence MIT](LICENSE). Les notices de
tiers sont conservées dans [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
OpenMultiview est indépendant de vMix, qui reste un logiciel distinct avec sa
propre licence.
