# Configuration du multiview

## Langues et liens de rappel

Le sélecteur **Français / English / Español** traduit l’interface et mémorise la
langue dans ce navigateur. `Lang=en` et `Lang=es` permettent de la rappeler par
URL. Les noms et IDs de vos sources, vos modèles et vos réglages sont conservés.

Les anciens liens `?Inputs=...&Settings=...&MaskSettings=...` restent acceptés.
Les nouveaux liens volumineux placent les paramètres après `#` pour éviter
« URI Too Long » sur un hébergement public. Cette partie reste dans le
navigateur et n’est pas envoyée au serveur HTTP. **Copiez le lien entier** : il
contient toujours les écrans, leurs IDs et tous les réglages pour un rappel après
redémarrage, sans dépendre d’une sauvegarde du serveur public.

## Déplacer un preset vMix sur un autre PC

1. Sur le PC d’origine, vérifiez l’API dans **Connexion**. Si les entrées HTML et
   vMix sont sur le même PC, utilisez `127.0.0.1` et le port de son Web Controller.
   Une IP fixe dans le lien continuera de désigner cette adresse après le transfert.
2. Dans **Sauvegarde & URL → Changer de PC vMix**, choisissez le mode et cliquez
   sur **Mettre à jour les URL vMix**. Cela recharge les navigateurs gérés.
   Faites cette opération hors antenne. Pour une entrée manuelle, copiez le lien
   de l’écran dans les propriétés de la source HTML.
3. Après la confirmation, enregistrez le preset dans vMix. Transférez le preset
   et les médias nécessaires. Conservez les IDs des inputs.
4. Sur le nouveau PC, ouvrez le preset. Les réglages s’affichent directement.
   Pour les modifier dans OpenMultiview, cliquez sur **Récupérer depuis vMix**
   dans **Sauvegarde & URL** une fois les pages chargées. Le bouton importe les
   écrans identifiés au layer 10, conserve les autres écrans de la configuration
   et garde l’adresse de l’API utilisée pour l’import. Si plusieurs régies sont
   présentes, sélectionnez d’abord leur identifiant dans **Connexion**.
   Si l’API vMix omet les URL des navigateurs, les pages ouvertes transmettent
   les réglages au compagnon. Attendez quelques secondes après son démarrage
   avant de relancer la récupération.

| Mode | Au chargement du preset |
| --- | --- |
| **Portable · site en ligne** | vMix ouvre la page HTTPS même quand l’application est absente. Internet et l’accès du navigateur vMix à l’API locale sont nécessaires. Le compagnon peut démarrer plus tard. |
| **Local · hors ligne** | Lancez OpenMultiview sur le PC vMix avant d’ouvrir le preset. Les pages sont servies en local et fonctionnent sans Internet. |

Le site HTTPS propose le mode portable par défaut. L’application Windows et
le serveur local gardent le mode local par défaut. Le choix est enregistré dans
la configuration. Un lien local ne peut rien charger si le serveur est arrêté.
En mode portable, la page en ligne utilise directement l’API vMix et recherche
le compagnon sur le PC pour la synchronisation, sans changer l’URL du preset.
Le navigateur intégré à vMix gère ses autorisations indépendamment de Chrome.
L’affichage portable tente d’abord de lire l’API du PC. Si une autorisation
reste en attente, cliquez sur **Connecter à vMix** dans la source HTML.
En cas de blocage, lancez OpenMultiview Offline sur le PC vMix puis cliquez
sur **Ouvrir cet écran en local**. Le lien garde le numéro d’écran et les
réglages de l’URL. Le mode de la page de configuration reste inchangé.

Les nouveaux liens automatiques contiennent un écran compressé après
`#ConfigZ=`, y compris quand le compagnon répond. L’écran démarre sur ces données
même si le PC possède une autre sauvegarde portant le même nom. Les modifications
ultérieures d’un écran associé aux mêmes IDs restent synchronisées. Le bouton
**Copier l’URL** conserve la sauvegarde complète de tous les écrans. Si la
commande vMix est trop longue, collez cette URL directement dans la source.

Les anciens liens courts `PC` et `Screen` continuent d’utiliser les sauvegardes
locales. Sans sauvegarde, une source HTML qui porte encore le nom attribué par
OpenMultiview et possède une seule entrée parente au layer 10 permet de retrouver
les vidéos. Seul le PC d’origine ou une sauvegarde complète permet de retrouver
les réglages absents du lien. Mettez ces URL à jour avant le transfert.

## Thème de chaque écran

Dans **Disposition → Le style de cet écran**, choisissez **Classique** pour
conserver l’habillage historique, ou **OpenMultiview** pour les bandeaux bleu
nuit, les libellés menthe/corail et les repères Preview/Program de l’accueil.
Le changement est envoyé immédiatement aux pages connectées de cet écran.
Il conserve les réglages de texte et de vumètre et les couleurs personnalisées
des layers. Chaque écran peut utiliser un thème différent.

Le thème est enregistré dans les modèles, le compagnon local et les URL de
rappel (`Theme` et `Config`). Les anciens liens sans thème conservent le rendu
classique, y compris le réglage audio historique des sorties.

Le troisième style, **Tally latéraux**, ajoute des voyants de part et d’autre
du nom : **Preview à gauche, Program à droite**. Chaque voyant allumé porte
le numéro de son mix. Un input peut afficher plusieurs voyants, y compris
Preview et Program simultanément. Le bandeau conserve les positions de texte
et le fond transparent réglés pour la vignette ; les deux autres styles restent
disponibles.

Dans la même carte, **Texte de toutes les vignettes** règle la position du texte,
son fond et sa taille pour tous les écrans du PC. Cliquez **Appliquer à tous les
écrans** pour remplacer ces trois réglages sur les vignettes existantes. Les
nouvelles vignettes et les nouveaux écrans héritent aussi de ces valeurs. Les
deux thèmes les utilisent ; les couleurs, l’audio, les sources et leurs IDs
restent conservés. Chaque layer peut ensuite être ajusté individuellement.

Le **Plan des layers** représente l’habillage choisi : libellés centrés en
Classique, bandeaux en OpenMultiview, position du texte, fond transparent ou
coloré et tally provenant de l’état actuel de vMix. Le contour de sélection est
séparé du tally. Le plan ne fournit pas de retour vidéo.

Pour une sortie OUTPUT / PGM ou une entrée PREVIEW / PVW, le bandeau du bas
affiche le nom de la source actuellement à l’antenne ou en preview. Il suit les
changements de vMix sans changer l’ID ni l’affectation du layer. Les Mix utilisent
leur propre source active ou preview ; les médias dont le nom contient ces mots
conservent leur nom.

**Afficher PROGRAM/PREVIEW en haut** règle les repères de tous les écrans du PC.
Dans **Sources & layers → Affichage**, **Repère PROGRAM/PREVIEW en haut** permet
d’affiner chaque vignette. Ce réglage est indépendant de **Nom de la source** :
vous pouvez conserver le repère du haut en masquant le bandeau du bas, ou
l’inverse. Les deux thèmes le prennent en charge, et le choix est mémorisé dans
les modèles et les URL. Sans modification, les anciennes configurations restent
sans repère en Classique et avec repère en OpenMultiview.

### Tally des mix et sources imbriquées

Dans **Disposition → Tally des mix de cet écran**, les mix détectés dans l’API
apparaissent automatiquement. Activez ou désactivez chacun et choisissez ses
couleurs Preview et Program. **Configurer ce mix** permet aussi de préparer
un mix absent de l’API. Les couleurs sont propres à cet écran et s’appliquent
aux trois styles. **Couleurs par défaut** restaure la palette du style en
conservant les activations. Sans couleur imposée au Mix 1, les couleurs
personnalisées de chaque vignette restent prioritaires pour ce mix.

Dans **Sources & layers → Tally & cadre → Mix suivi par le tally**, choisissez
tous les mix activés ou un seul mix. Un mix désactivé sur l’écran reste ignoré.
Le cadre et le nom prennent la couleur Program avant Preview, puis celle du mix
au numéro le plus bas. Le style Tally latéraux affiche tous les états retenus
à côté du nom, avec leurs couleurs respectives.

Le tally suit les sources effectivement présentes dans les layers actifs d’une
composition et dans la sortie d’un Mix imbriqué. Par exemple, si le programme
principal contient une composition avec le Mix 2, la caméra au programme du
Mix 2 est aussi au programme du Mix 1. Un changement dans le Mix 2 met à jour
les deux tally. Sa source Preview seule ne devient pas Program. Les layers
désactivés ou explicitement invisibles sont ignorés, et les références en boucle
sont interrompues. Les overlays actifs du mix sont également pris en compte.

### Safe areas et cadrage

Dans **Disposition → Safe areas & cadrage**, activez les repères pour cet écran.
Les zones d’action et de titres se règlent séparément, avec des marges en
pourcentage depuis chaque bord de l’image. Les préréglages **5 % / 10 %** et
**3,5 % / 5 %** servent de points de départ ; les marges restent modifiables.
Vous pouvez ajouter une croix centrale et un cadre de ratio **4:3, 1:1, 9:16
ou 2.39:1**, puis régler la couleur, l’opacité, l’épaisseur et le type de trait.

Les repères sont visibles dans le plan et dans l’habillage envoyé à vMix.
Ils restent indépendants du nom, du cadre et du tally de la vignette. Pour en
masquer certains, utilisez **Sources & layers → Tally & cadre → Repères safe
area → Masqués sur cette vignette**. Les safe areas sont désactivées par défaut.
Les réglages de cadrage, les palettes et le mix suivi par chaque vignette sont
conservés dans les modèles, les sauvegardes locales et les liens de rappel.

## Démarrage sur le PC vMix

Avec Node.js installé, lancer dans le dossier du projet :

```powershell
node server.js
```

Ouvrir `http://127.0.0.1:8090/config.html` dans Chrome ou Edge. Le serveur local synchronise les pages même lorsque vMix utilise son propre navigateur. Il doit rester lancé pendant l’utilisation ; le relancer après un redémarrage du PC. Les configurations sont conservées dans `%LOCALAPPDATA%/multiview-vmix`, indépendamment du dossier du projet. `MULTIVIEW_PORT` et `MULTIVIEW_DATA_DIR` permettent de changer le port et le dossier de sauvegarde.

Les pages servies par un serveur statique local, par exemple `http://127.0.0.1:5500`, détectent aussi automatiquement ce serveur sur le port 8090. Elles peuvent garder leurs URL actuelles. Les pages de configuration et d’affichage partagent les réglages par le serveur, même avec des profils navigateur distincts. Le serveur reste accessible uniquement sur le PC. Après une modification des fichiers, recharger la configuration puis utiliser « Actualiser dans vMix » dans la carte du layer HTML pour recharger cette page. Le bandeau « Synchronisation locale active » confirme la connexion au serveur ; « Serveur de synchronisation requis » ou « Synchronisation interrompue » signale une liaison absente.

La configuration utilise des styles indépendants de l’affichage multiview. Le sélecteur d’écran est en haut, et cinq onglets organisent les réglages : « Disposition », « Sources & layers », « Horloge & infos », « Connexion » et « Sauvegarde & URL ». Les onglets restent accessibles pendant le défilement. Les noms complets des sources et des entrées sont affichés dans la liste et dans le détail du layer ; le plan permet aussi de sélectionner une vignette. Sur une petite fenêtre, les panneaux se disposent verticalement.

1. Choisir un identifiant de PC, l’adresse et le port API vMix, puis enregistrer la connexion.
2. Régler le nombre d’écrans (de 1 à 32). Configurer chaque écran via le sélecteur « Écran à configurer ».
3. Vérifier que les caméras et les médias à afficher existent dans vMix. Dans « Disposition », la sélection « Sources du preset » est facultative. Sans sélection, le système choisit les sources. La recherche filtre les sources par nom, numéro ou ID. Pour un Quad avec dix sources sélectionnées, les quatre premières sont utilisées et les layers en trop sont désactivés.
4. Cliquer un preset. Le système crée et configure les entrées multiview, les layers et la page web nécessaires. Les entrées créées sont conservées et réutilisées par ID lors des constructions suivantes. Une entrée de regroupement existante peut être réutilisée lorsqu’elle appartient uniquement à cet écran.
5. Vérifier le statut « Page connectée · vMix OK ». Il confirme que la page est ouverte, qu’elle reçoit les réglages et qu’elle récupère des vignettes depuis l’API. Les commandes de placement nécessitent vMix 27 ou ultérieur.
6. Choisir l’habillage de chaque layer : texte sur l’image, au-dessus ou en dessous ; fond activé ou transparent ; vumètre dans l’image ou à côté. Avec un texte sans fond, le tally colore le texte. Augmenter l’espacement du modèle si les habillages extérieurs ont besoin de place.
7. Enregistrer le preset vMix pour conserver également les entrées créées et leurs IDs. Les URL de rappel restent disponibles pour ouvrir les affichages séparément ou ajouter leurs entrées navigateur manuellement.

Une source de type Output, ou nommée OUTPUT / PGM / PROGRAMME, utilise les niveaux stéréo du Master. La mention `BUS A`, `BUS B` (jusqu’à G) dans le nom de l’input prend priorité et sélectionne ce bus, y compris pour un autre input. L’ancien nom `PGM+A` reste accepté. Le mute correspond au Master ou au bus choisi. Les autres inputs utilisent leur propre audio. Un bus absent de l’API affiche un vumètre silencieux et est signalé dans le détail du layer, sans reprendre les niveaux d’un autre bus.

Dans les anciennes configurations sans `PC` ni `Config`, les vumètres OUTPUT / PGM sont masqués par défaut. Un réglage `vu: true` explicite reste respecté, avec le Master ou le bus indiqué dans le nom. Cette préférence est conservée dans les URL de rappel et lors de l’import dans la configuration ; les vumètres des autres sources gardent leur comportement habituel.

Activer « Décompte vidéo / infos liste » pour afficher le temps restant d’un média et son indicateur de boucle. Pour une source `VideoList`, l’habillage ajoute le titre renvoyé par vMix et le temps écoulé, comme `player.html`. Ces informations suivent aussi la liste lorsqu’elle passe sur OUTPUT / PGM, un Mix ou une source Virtual. Le changement de média met les informations à jour ; une caméra ou une liste vide les masque. Le décompte conserve sa taille réduite et les vumètres restent contrôlés par leur réglage indépendant.

Pour un média hors liste, le décompte tient compte des points **Mark In** et **Mark Out** de vMix. Si le début est à 10 s et la fin à 40 s, il reste 30 s avant le début et 15 s à la position 25 s. Le temps écoulé part de zéro au point In. Sans point In ou Out, le calcul utilise le début ou la fin du fichier. Ces règles s’appliquent aussi à `player.html`.

Avec vMix 30, le temps écoulé et le décompte d’une `VideoList` utilisent les attributs `totalPosition`, `totalRemaining` et `totalDuration` du nœud `<list>`. vMix calcule ces totaux selon les éléments activés et ses options de lecture. Sans ces attributs, le décompte utilise la durée et la position du clip courant. Le réglage « Auto Next » n’étant pas exposé explicitement dans l’API XML, aucune icône d’enchaînement n’est affichée.

Les URL de rappel à copier embarquent les paramètres de tous les écrans, y compris l’adresse vMix. Elles conservent aussi le format ancien `Inputs=key:ID-A,key:ID-B&Settings=…&MaskSettings=…`, correspondant à l’écran choisi, pour les clients qui ne lisent pas `Config`. `IP` et `Port` rappellent la connexion vMix. `PC`, `Screen` et `Config` permettent de retrouver les autres écrans. Pour un multiview automatique réparti en groupes, `Inputs` référence directement les groupes vidéo et `MaskSettings` masque leurs layers inutilisés.

Un écran associé à `PC` retrouve les derniers réglages enregistrés pour cet identifiant. Les anciennes URL sans `PC` ni `Config` affichent leurs propres sources et réglages, sans recevoir la configuration « régie » ni l’écraser. Le lien « Configuration » importe ces paramètres sous un identifiant distinct ; ajouter un `PC` explicite permet ensuite de relier la configuration et les affichages. Les anciennes URL `Input`, `Inputs`, `Input2`, `Settings` et `MaskSettings` restent utilisables, notamment `?Input=key:IDENTIFIANT-VMIX`, `?Inputs=key:ID-A,key:ID-B` et les numéros d’entrée. Les masques anciens enregistrés sous forme de classes CSS restent lus. Les réglages de layers existants basés sur le numéro de source restent lus ; les nouveaux réglages utilisent son identifiant stable.

Dans « Sauvegarde & URL », le bouton « Copier l’URL » récupère l’adresse complète sans l’afficher au milieu des réglages. « Voir l’URL complète » ouvre un champ lisible et sélectionnable. Le bouton « Ouvrir cet écran » en haut de page ouvre directement l’écran sélectionné.

## Presets de disposition

Les presets 1 à 8 reprennent les dispositions des références :

Chaque écran est au format 16:9, et chaque vignette vidéo conserve aussi ce format. Les aperçus affichent le même cadrage et le même espacement que les positions appliquées dans vMix. Les grilles sont regroupées sans espace ajouté entre les rangées : pour 6 sources, les deux rangées de trois vidéos sont centrées verticalement ; pour 12 sources, les trois rangées de quatre vidéos sont centrées. Les régions inutilisées restent sur les bords afin de préserver les proportions. Les dispositions déjà mémorisées gardent leurs positions jusqu’à l’application explicite d’un preset.

| Preset | Disposition | Vignettes vidéo |
| --- | --- | --- |
| 1 | PVW / PGM en haut, 8 sources en dessous | 10 |
| 2 | PGM / PVW à gauche, 8 sources à droite | 10 |
| 3 | PVW / PGM en haut, 6 sources en dessous | 8 |
| 4 | PGM / PVW à gauche, 6 sources à droite | 8 |
| 5 | Grand PGM et 5 sources | 6 |
| 6 | Grille de 8 sources et PGM en bas à droite | 9 |
| 7 | Grand PGM en haut à gauche et 12 sources autour | 13 |
| 8 | Grand PVW en haut à droite et 12 sources autour | 13 |

Chaque preset s’applique à l’écran sélectionné. Lorsqu’une disposition réserve une case PVW ou PGM, OpenMultiview réutilise l’entrée **Preview** ou **Output** de vMix, même renommée. Les retours déjà nommés PVW, Preview, PGM ou Programme restent reconnus. Si le retour manque, l’application demande sa création à vMix et attend son identifiant avant de l’affecter. Les écrans partagent ces entrées. Une grille seule ne crée aucun retour.

Dans **Sources & layers**, le menu **Source du layer** permet aussi d’ajouter un retour manquant à une vignette. Si vMix ne confirme pas l’ajout, vérifier les entrées Preview et Output dans vMix avant de réappliquer la disposition. Enregistrer le preset vMix pour conserver les entrées.

Des grilles de 12 et 16 sources sont aussi disponibles pour les écrans répartis sur plusieurs entrées vMix.

Les presets 7 et 8 remplissent une grille de quatre colonnes et quatre rangées : la grande vignette occupe quatre cases, les douze autres une case chacune. Leurs treize vues sont réparties automatiquement dans deux groupes vidéo de dix et trois layers, avec la source HTML au layer 10 de l’entrée principale.

Un écran peut réunir plus de dix vignettes à partir de plusieurs entrées vMix, chacune limitée à dix layers. Vous pouvez sélectionner toutes les entrées contributrices ou seulement l’entrée qui les regroupe. Les références imbriquées ne créent pas de doublons. Les positions des regroupements sont prises en compte dans les cadres des vignettes ; les commandes de placement ciblent les layers vidéo finaux, avec des coordonnées corrigées pour leur parent.

Les entrées PGM / PVW et les sorties Mix ou Virtual restent des vignettes, même si elles contiennent des layers, sauf lorsqu’elles sont explicitement sélectionnées comme source multiview.

## Entrées automatiques et connexion des pages

Le layer 10 de l’entrée principale de chaque écran est toujours réservé à sa source HTML, à zoom 100 % et position centrée. Il est activé au-dessus des vidéos et exclu de la sélection des sources vidéo. Pour quatre vignettes, les layers 1 à 4 contiennent les vidéos, les layers 5 à 9 sont désactivés et le layer 10 contient la page web. Pour dix vignettes, un groupe vidéo supplémentaire est placé au layer 1 de l’entrée principale. Pour seize vignettes, deux groupes vidéo transparents contiennent dix et six sources, puis l’entrée principale les regroupe aux layers 1 et 2, avec sa page web au layer 10. Les groupes vidéo peuvent utiliser leurs dix layers ; chaque écran possède une seule source HTML dans son entrée principale. Aucun input ne dépasse dix layers.

« Sources & layers » affiche une carte dédiée au layer 10 avec l’entrée HTML, son ID et son état. À l’ouverture de la configuration, les écrans automatiques dont la source HTML manque ou occupe un autre layer sont corrigés dès la connexion à vMix. Une source HTML absente est créée ; une entrée existante est réutilisée. La source est attachée au layer 10 avant le chargement de l’URL. Les IDs, les sources vidéo, leurs positions et leurs désactivations sont conservés. Si la correction est interrompue, utiliser « Créer la source HTML », « Recharger la source HTML » ou « Rétablir le layer 10 » dans cette carte. L’ID créé est enregistré immédiatement pour éviter les doublons lors d’une reprise. Pour une configuration construite manuellement, affecter la source HTML contenant l’URL de l’écran au layer 10 de son input principal.

Les groupes inutilisés sont conservés lorsque vous passez à un preset plus petit. Leurs layers sont désactivés et exclus de l’habillage. Revenir à un preset plus grand réutilise les mêmes IDs. Les IDs sont mémorisés immédiatement à leur création, y compris en cas d’interruption. Si une entrée a été supprimée de vMix, sa recréation reçoit un nouvel ID attribué par vMix ; les réglages sont reliés à cet ID automatiquement. Les entrées qui existent encore conservent leur ID.

Dans « Sources & layers », sélectionner un layer puis choisir « Source du layer » pour lui affecter une entrée vidéo directement dans vMix. L’entrée multiview garde son ID et le layer conserve sa position. « Aucune source » désactive le layer et le retire du plan et de l’affichage. Pour le réactiver, ouvrir la liste repliée « Layers désactivés », sélectionner son numéro et lui affecter une source. Les layers de regroupement et de navigateur ne sont pas proposés comme vignettes. Les affectations, y compris les layers désactivés, sont conservées dans les modèles nommés et les URL de rappel.

Les IDs des inputs, les affectations des sources et les positions prévues sont reliés à la configuration pendant la construction, avant la création de la source HTML. Les sources restent modifiables si vMix n’a pas encore renvoyé les layers dans son XML ou si la construction a été interrompue. Un layer prévu mais absent de la réponse porte la mention « En attente de vMix ». Les inputs de regroupement vides sont exclus des sources vidéo. Quand le XML contient les layers sans coordonnées, les positions mémorisées servent à placer l’habillage ; les coordonnées explicitement renvoyées par vMix restent prioritaires. La construction attend la confirmation des affectations dans l’API avant d’annoncer sa réussite.

Le suivi des pages fonctionne avec le serveur local entre Chrome et le navigateur vMix, ou via BroadcastChannel et le stockage local pour un même profil navigateur en hébergement statique. Chaque page envoie un signal toutes les deux secondes. Une fermeture ou une perte de connexion est détectée au plus tard après douze secondes. Le statut différencie une page absente, une page présente sans API vMix, une page sans vignette et une page à jour avec vMix connecté.

La configuration défile verticalement jusqu’aux réglages et aux URL ; l’affichage multiview conserve son cadrage fixe.

## Modèles personnalisés

Dans « Disposition », l’espacement entre les vignettes se règle de 0 à 20 % pour chaque écran. Les nouveaux modèles utilisent 2 % par défaut. Choisir l’espacement avant d’appliquer un modèle, ou cliquer « Appliquer l’espacement » pour modifier un modèle déjà construit. Ce bouton conserve les centres des vignettes, les sources, les IDs et les layers désactivés. Le zoom reste uniforme et les vignettes restent en 16:9. Les aperçus des presets suivent l’espacement choisi. Les configurations existantes conservent leur placement jusqu’à une modification explicite. Les anciens modèles automatiques sans réglage d’espacement sont reconnus avec leur ancienne marge de 13 %. L’espacement choisi et le placement appliqué sont mémorisés dans les modèles nommés et les URL de rappel.

Après avoir positionné vos layers dans vMix, cliquer « Mémoriser les positions vMix actuelles » pour chacun des écrans, puis donner un nom et cliquer « Mémoriser les écrans ». Le rappel restaure l’habillage et applique les positions mémorisées à vMix. Les modèles nommés sont conservés dans le navigateur de configuration, par identifiant de PC ; les URL restent transportables.

Le placement utilise un zoom uniforme pour préserver les proportions. Un modèle personnalisé avec des zooms X et Y différents peut conserver l’habillage mais ne peut pas appliquer automatiquement ces positions : un message l’indique. Le choix d’un preset de disposition affecte les sources et construit les layers. Le rappel d’un modèle personnalisé réaffecte les sources, réapplique les désactivations et restaure ses positions mémorisées ; les entrées existantes gardent leur ID et les entrées automatiques manquantes sont reconstruites si nécessaire. Si une commande échoue au milieu du rappel, les commandes déjà exécutées restent appliquées ; corriger la connexion et relancer le rappel.

Les URL de navigateur restaurent l’habillage. Pour retrouver également le placement vidéo après la fermeture de vMix, enregistrer le preset vMix après l’application d’un modèle, ou rappeler le modèle dans la page de configuration.

## Hébergement public et statique

`config.html` et `index.html` restent disponibles dans l’image Docker/nginx. Sans le serveur local, le contrôle en direct repose sur BroadcastChannel et le stockage local : les pages doivent partager le même site et le même profil navigateur. Chrome et le navigateur intégré à vMix nécessitent le serveur local pour communiquer. Le serveur écoute uniquement sur `127.0.0.1`, pour un contrôle sur le PC concerné.

Le site statique peut être partagé publiquement. Chaque visiteur interroge son propre vMix : `127.0.0.1` désigne son ordinateur, et les réglages restent dans son navigateur. Partager l’adresse du site ne partage pas le vMix ni les réglages d’un autre utilisateur. Chaque utilisateur doit conserver ses propres IDs de sources et URL de rappel. Une mise à jour du site modifie toutefois la version chargée par tous ; les anciennes URL restent compatibles.

Le site officiel `https://vincentberry.github.io/openmultiview/` détecte le compagnon sur le port 8090. Le serveur accepte cette origine HTTPS et les pages locales ; il refuse les autres et reste lié à `127.0.0.1`. Le conteneur nginx ne fournit pas les API de synchronisation : chaque utilisateur lance son compagnon sur son PC. Les URL complètes restent utilisables séparément sur un hébergement statique. Voir [la publication publique](publication.md) pour autoriser un domaine personnalisé.

L’accès d’une page publique à l’API locale dépend aussi du navigateur et de ses autorisations. Utiliser HTTPS pour le site ; Chrome peut demander l’autorisation d’accès au réseau local. Les autres navigateurs et le navigateur intégré à vMix peuvent appliquer des restrictions différentes. Voir la [documentation Chrome sur l’accès au réseau local](https://developer.chrome.com/blog/local-network-access?hl=fr).

La page reste un habillage transparent ; les vidéos sont fournies par les layers de vMix. Le plan de disposition de la configuration est un schéma, pas un retour vidéo.

## Vérification

```powershell
node --test tests/*.test.js
```

Référence des commandes : [vMix Shortcut Function Reference](https://download.vmix.com/help29/ShortcutFunctionReference.html).
