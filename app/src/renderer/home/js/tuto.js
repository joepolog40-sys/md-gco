// Onglet Tutoriel : apprendre à se servir de l'app MD (le live, puis les setlists et les chants).
// ⚠️ À METTRE À JOUR À CHAQUE LIVRAISON (Jo, 05.12.2026) : dès qu'un bouton, une touche ou un écran change,
// corriger le texte ci-dessous, puis mettre TUTO_VERSION = la version de package.json (test/tuto.test.js le vérifie).
import { $ } from './core.js';

export const TUTO_VERSION = '1.21.1';

const T = {
  live: {
    t: '🎛 Le live (pendant la louange)',
    intro: 'Tout ce qu\'il faut pour diriger la louange depuis l\'ordi : le clic, la voix guide, les percus, le pad, et les musiciens qui suivent sur leur téléphone.',
    steps: [
      ['Avant de commencer', `
        <ul>
          <li>Branche ton casque (filaire de préférence : le Bluetooth a du retard).</li>
          <li>Si tu sors en stéréo séparée (in-ears / façade) : <b>clic + voix guide à gauche</b>, <b>percus + pad à droite</b>. Ça se règle dans <b>⚙️ Réglages → 🎧 Sorties &amp; décompte</b>. Chaque côté s'allume et se coupe séparément.</li>
          <li>Dans <b>🗂 Setlists</b>, choisis la setlist du jour et clique <b>📱 Lien musiciens</b> : le lien est copié, envoie-le sur WhatsApp. Les musiciens l'ouvrent sur leur téléphone et suivent tout seuls (rien à toucher pour eux).</li>
          <li>Clique <b>🎛 Ouvrir la feuille MD</b>.</li>
        </ul>`],
      ['Se repérer dans la feuille MD', `
        <ul>
          <li>En haut, une rangée d'onglets : <b>☰ Vue d'ensemble</b> (déroulé), <b>🥁 Métronome</b>, puis <b>un onglet par chant</b>. Cliquer un chant l'affiche aussi chez les musiciens.</li>
          <li>Chaque chant = une bande de cases colorées (une case par section) : nom, degrés Nashville en grand, appel du MD, intensité en filigrane.</li>
          <li>Le bouton <b>1 4 5 ⇄ G C D</b> passe des degrés aux accords. À côté, un petit bouton passe de <b>Normal</b> à <b>Basse</b> : Normal = accords complets (C/E, Dsus4, Em7…), Basse = seulement la note que joue la basse (1/3 → 3, ou E). Chacun choisit sur son écran, les musiciens aussi.</li>
          <li>Barre du haut : <b>🔊 Clic</b>, <b>♪♪</b> (clic dédoublé), <b>🗣 Guide</b> (la voix qui annonce les sections), <b>💬 Indic. MD</b> (la voix lit aussi tes indications ; une indication toute neuve est lue par la voix de l'ordi le temps que celle du guide soit prête), <b>🥁 Percus</b>, <b>🎹 Pad</b>, <b>⚙️</b> (tous les réglages).</li>
        </ul>`],
      ['Lancer un chant', `
        <ul>
          <li>Clique l'onglet du chant, puis (si tu veux partir ailleurs qu'au début) clique la case de départ.</li>
          <li><b>▶ Play</b> : décompte (2 mesures par défaut), puis le chant démarre.</li>
          <li><b>6/8</b> : comme MultiTracks, le BPM est celui de la <b>noire</b> ; le clic joue les <b>6 croches</b> (le 1 fort, le 4 moyen) et la voix compte <b>1 2 3 4 5 6</b> ; 6 pastilles (3 + 3) suivent les croches.</li>
          <li>Ou <b>🔊 Clic seul</b> : le clic tourne tout seul au tempo du chant, le temps que le groupe se prépare. Puis <b>▶ Play</b> ou <kbd>Entrée</kbd> : on finit la mesure, décompte, et c'est parti. <b>■ Arrêter le clic</b> pour annuler.</li>
          <li>En bas, le panneau live affiche la section en cours, la mesure, les temps, ton appel et la section suivante. La voix guide annonce la section suivante une mesure avant.</li>
        </ul>`],
      ['Pendant le chant', `
        <p>Touches d'origine ci-dessous : tu peux toutes les changer dans <b>⚙️ Réglages → ⌨️ Raccourcis du live</b>.</p>
        <table class="tkeys">
          <tr><td><kbd>Espace</kbd> ou <b>↻1</b></td><td>refaire la section en cours une fois de plus (re-appui = annuler)</td></tr>
          <tr><td><kbd>L</kbd> ou <b>∞</b></td><td>boucler la section jusqu'à nouvel ordre (re-appui sur <kbd>L</kbd> = sortir de la boucle, sans annonce spéciale)</td></tr>
          <tr><td>clic sur une case</td><td>aller à cette section (les flèches du clavier ne changent pas de section)</td></tr>
          <tr><td><kbd>R</kbd> <kbd>C</kbd> <kbd>P</kbd></td><td>aller au refrain / couplet / pont</td></tr>
          <tr><td><kbd>↑</kbd> ou <kbd>D</kbd> ou <b>⤒ Début</b></td><td>« on est au début de cette section » (le groupe a recommencé la section)</td></tr>
          <tr><td><kbd>1</kbd> ou <b>⤓ Caler le 1</b></td><td>appuie pile sur un 1 du groupe : le clic se cale dessus</td></tr>
          <tr><td><kbd>+</kbd> <kbd>−</kbd> · <kbd>T</kbd></td><td>tempo +1 / −1 · tap tempo (tape les noires avec le groupe)</td></tr>
          <tr><td><kbd>B</kbd> ou <b>🥁 Fade out</b></td><td>fondu des percus sur une mesure (re-appui = elles reviennent)</td></tr>
          <tr><td><kbd>M</kbd> ou <b>📣 Message</b></td><td>message géant sur l'écran de tous les musiciens</td></tr>
          <tr><td><kbd>Échap</kbd></td><td>tout arrêter</td></tr>
        </table>`],
      ['Quand ça ne se passe pas comme prévu', `
        <ul>
          <li><b>⏸ Standby</b> (<kbd>Entrée</kbd>) : le chant s'arrête mais <b>le clic, les percus et le pad continuent</b> (les percus restent celles de la section que tu as quittée, même quand tu choisis une autre section). Le panneau du bas s'agrandit : en haut <b>▶ Repartir</b> et <b>⛔ Panic</b>, puis <b>une grande case par grille d'accords</b> du chant (×3 = nombre de passages). Clique ce que le groupe joue (ou une case de la structure en haut), puis <b>▶ Repartir</b> ou <kbd>Entrée</kbd> : la section repart pile sur le prochain 1.</li>
          <li><b>⛔ Panic</b> (<kbd>X</kbd>) : tout s'arrête, clic compris. <kbd>X</kbd> à nouveau = on repart <b>tout de suite</b>, le 1 tombe sur ton appui. <kbd>Entrée</kbd> depuis Panic = juste remettre le clic.</li>
          <li><b>🎹 Impro</b> (<kbd>I</kbd>, en standby) : pour une suite d'accords qui n'est pas dans la structure (moment spontané). Le pavé s'ouvre en haut du panneau. Tape les degrés <b>au clavier</b> (<kbd>1</kbd> à <kbd>7</kbd>, <kbd>B</kbd> = ♭, <kbd>/</kbd> = renversement, <kbd>M</kbd> = mineur, <kbd>⌫</kbd> = effacer le dernier, <kbd>Suppr</kbd> = tout effacer) ou avec les boutons, ou choisis une suite toute faite. Chaque appui part tout de suite : la suite s'affiche en grand chez tous les musiciens, avec les accords. <kbd>I</kbd> ou <kbd>Échap</kbd> ferme le pavé, <kbd>Entrée</kbd> fait repartir le chant.</li>
        </ul>`],
      ['Fin du chant et chant suivant', `
        <ul>
          <li>À la fin d'un chant, l'app passe en « ■ FIN DU CHANT » : <b>le clic continue</b>. <kbd>Entrée</kbd> = reprendre ce chant au début.</li>
          <li><b>⏭ Chant suivant</b> (ou <kbd>N</kbd>, à tout moment) : la page passe au chant suivant, le clic part seul à son tempo et le pad dans sa tonalité. Puis <kbd>Entrée</kbd> ou <b>▶ Play</b> = départ avec le décompte. Les musiciens basculent tout seuls.</li>
        </ul>`],
      ['🥁 Le métronome seul', `
        <ul>
          <li>Onglet <b>🥁 Métronome</b> (à côté de Vue d'ensemble) : juste le clic, sans chant. Pratique pour un temps de prière, une répé ou s'échauffer.</li>
          <li><b>▶ Démarrer</b> ou <kbd>Espace</kbd> : le premier clic part <b>tout de suite, sur ton appui</b>. Tempo : <b>−1 / +1 / −5 / +5</b>, la barre, <kbd>+</kbd> <kbd>−</kbd> ou les flèches (<kbd>Maj</kbd> = de 5 en 5), ou <b>👆 Tap</b> / <kbd>T</kbd>.</li>
          <li>Choisis la mesure (4/4, 6/8…), le son, l'accent, le dédoublé et le volume.</li>
          <li><b>🎹 Pad</b> + la tonalité : une nappe tenue avec le clic. <b>🥁 Percus</b> : shaker, tambourin… joués avec le clic (à droite, comme en live).</li>
          <li>« Tempo et tona d'un chant » : un clic reprend le tempo, la tonalité et la mesure d'un chant de la setlist.</li>
          <li>Il joue même si le clic du live est coupé, continue si tu changes d'onglet, et s'arrête tout seul dès que tu lances un chant.</li>
        </ul>`],
      ['Les musiciens', `
        <ul>
          <li>Ils ouvrent le lien reçu sur WhatsApp : ils voient le chant que tu as choisi, la section en cours, les degrés (ou les accords) et les messages.</li>
          <li>Ils peuvent passer en <b>🎧 Répétition</b> pour s'entraîner seuls : dès que tu lances la louange, ils repassent automatiquement en live.</li>
        </ul>`]
    ]
  },
  sets: {
    t: '🗂 Setlists et chants',
    intro: 'Préparer le dimanche : créer la setlist, choisir et ajuster les chants, et entretenir la bibliothèque.',
    steps: [
      ['Créer une setlist', `
        <ul>
          <li>À l'ouverture, l'app arrive toujours sur <b>🗂 Setlists</b>, sur la <b>prochaine setlist</b> (la plus proche à venir).</li>
          <li>Onglet <b>🗂 Setlists</b> → <b>＋ Nouvelle setlist</b>.</li>
          <li>Choisis la <b>date</b> : le nom se remplit tout seul (tu peux le changer). Ajoute un thème ou une remarque si tu veux.</li>
          <li>Tout s'enregistre tout seul, il n'y a jamais de bouton « Enregistrer ».</li>
        </ul>`],
      ['Ajouter des chants', `
        <ul>
          <li>Les chants viennent de la <b>bibliothèque connectée</b> (voir plus bas).</li>
          <li><b>＋ Ajouter des chants</b> : cherche par titre ou tonalité, clique un chant pour l'ajouter (re-clic = le retirer), puis <b>Terminé</b>.</li>
          <li>Ordre : attrape la poignée <b>⋮⋮</b> et glisse le chant à sa place.</li>
          <li>Sur chaque ligne : <b>Tona</b> et <b>BPM</b> pour ce dimanche, et le menu de <b>structure</b> si le chant en a plusieurs versions.</li>
          <li><b>✕</b> retire le chant (2 clics).</li>
        </ul>
        <p class="tnote">📌 Chaque setlist garde <b>sa propre copie</b> des chants : ce que tu changes pour ce dimanche ne touche ni la bibliothèque ni les autres setlists.</p>`],
      ['Ajuster un chant pour ce dimanche', `
        <ul>
          <li><b>🎛 Ouvrir la feuille MD</b>, clique l'onglet du chant, puis <b>✏️ Mode édition</b>.</li>
          <li>Clique un texte d'une case (nom, degrés, appel, repère, note) pour le changer.</li>
          <li>Glisse une case par sa poignée pour la déplacer (<kbd>Alt</kbd>/<kbd>Ctrl</kbd> + glisser = la copier). Tire le bord droit pour changer le nombre de mesures.</li>
          <li>Intensité : glisse les poignées de début / fin dans la case (<b>＋ point</b> pour un point au milieu).</li>
          <li><b>⬇ Drop</b> : choisis le temps exact où il tombe et son son ; en live il y a un compte à rebours. <b>Breakdown</b> = flèche affichée seulement.</li>
          <li><b>🥁</b> sur une case = les percus de cette section (bouton 🔊 pour écouter). Le menu « 🥁 Percus » du chant les met partout d'un coup (« auto » selon les sections).</li>
          <li>Ajouter une section : les boutons <b>+ Couplet / + Refrain…</b> l'insèrent après la case choisie. <kbd>Ctrl</kbd>+<kbd>D</kbd> dupliquer, <kbd>Suppr</kbd> supprimer, <kbd>Ctrl</kbd>+<kbd>Z</kbd> annuler.</li>
          <li>Option du chant <b>🆓 Structure libre</b> : le live démarre directement en standby (pour un chant spontané).</li>
          <li><b>✓ Terminer</b> (ou <kbd>Échap</kbd>) quand c'est fini.</li>
        </ul>`],
      ['Garder ou partager la setlist', `
        <ul>
          <li><b>📱 Lien musiciens</b> : copie le lien à envoyer à l'équipe.</li>
          <li><b>🔒 Verrouiller</b> : plus rien ne bouge (pratique le dimanche matin). Pour déverrouiller : 2 clics.</li>
          <li><b>⧉ Dupliquer</b> : repartir d'une ancienne setlist. <b>⬇︎ Exporter</b> / <b>⬆︎ Importer</b> : passer une setlist à un autre ordi.</li>
          <li><b>⟲</b> sur un chant : le reprendre tel qu'il est dans la bibliothèque (tona, BPM et lead de ce dimanche gardés).</li>
          <li><b>↥ Biblio</b> sur un chant (propriétaires) : enregistrer ta version dans la bibliothèque connectée.</li>
        </ul>`],
      ['La bibliothèque connectée', `
        <ul>
          <li>Tu es toujours <b>connecté à une bibliothèque</b> : la tienne, ou celle d'une autre église (ex. Gospel Center Oron). Son nom est en haut de <b>📚 Bibliothèque</b>.</li>
          <li><b>Tes setlists piochent seulement dans la bibliothèque connectée.</b> Changer de bibliothèque ne touche pas aux setlists déjà faites.</li>
          <li>Au premier lancement, ou pour en changer : <b>🌐 Explorer</b> → clique une bibliothèque → <b>🔌 Me connecter</b> (ou <b>⚙️ Réglages → 🌐 → Connectée à</b>).</li>
          <li><b>Tu ne vois que</b> tes bibliothèques, celle où tu es connecté, et celles qu'on t'a <b>partagées</b> : dans 🌐 Explorer, <b>＋ Code</b> puis tape le code reçu (ex. 7K2Q-M9XD) et <kbd>Entrée</kbd>.</li>
          <li>Sans autorisation, la bibliothèque est <b>en lecture seule</b> : tu vois tout, tu ajoutes les chants à tes setlists, et tu ajustes le dimanche dans la setlist (tona, BPM, sections).</li>
          <li>Tes anciens chants perso ou modifiés ne sont jamais perdus : ils sont gardés dans <b>📦 Mes anciens chants</b> (dans 🌐 Explorer).</li>
          <li>Tout est gardé sur l'ordi : ça marche sans internet le dimanche. <b>⟳</b> (ou tout seul toutes les 6 h) récupère les nouveautés.</li>
        </ul>`],
      ['Modifier une bibliothèque (propriétaires)', `
        <ul>
          <li>Seuls les <b>propriétaires</b> (celui qui a créé la bibliothèque) et les <b>co-propriétaires</b> (👑) peuvent la modifier.</li>
          <li>Ouvre un chant et change ce que tu veux : titre, <b>Tona</b>, <b>BPM</b>, <b>Mesure</b>, et pour chaque section type, nom, <b>Mes.</b>, <b>Intensité</b> (0 à 10) et <b>degrés Nashville</b> (<kbd>Entrée</kbd> = nouvelle ligne, <code>_5</code> = accent souligné, <code>2'</code> = note de passage en petit ; accords complets : <code>1/3</code> renversement, <code>5sus</code>, <code>5sus2</code>, <code>6m7</code>, <code>4maj7</code>, <code>5⁷</code> septième, <code>4⁹</code> add9, <code>2maj</code> = 2 majeur).</li>
          <li><b>＋ Section</b>, <b>⋮⋮</b> pour déplacer, le graphique « Structure &amp; intensité » se règle en glissant ses points. <b>＋ Version</b> = une autre structure du même chant. Dès que tu touches à la structure d'une version existante, l'app demande : <b>✎ Modifier cette version</b> ou <b>＋ Nouvelle version</b> (une copie avec tes changements, à nommer ; l'originale ne bouge pas) ; <b>★ Mettre par défaut</b> = celle des nouvelles setlists. <b>🎯 Relever les mesures</b> : <kbd>Espace</kbd> au début de chaque section pendant la vidéo, puis <b>Appliquer</b>.</li>
          <li>Tes changements restent <b>en attente</b> (pastille <b>✎ À publier</b>, <b>＋ À publier</b> pour un nouveau chant) jusqu'à ce que tu publies : <b>☁️ n</b> à côté de la recherche publie tout d'un coup, ou <b>☁️ Publier</b> en haut du chant (<b>✓ Publié</b> quand il n'y a rien à publier). <b>⬇ Exporter</b> enregistre le chant (toutes ses versions) dans un petit fichier <b>.mdsong</b> à envoyer par WhatsApp ou mail ; l'autre l'ouvre avec <b>⬆︎ Importer</b> : s'il a déjà ce chant, il choisit <b>＋ Ajouter comme version</b>, <b>⟲ Remplacer</b> ou <b>⧉ Garder les deux</b> (il faut une bibliothèque que tu peux modifier). <b>↺ Original</b> (2 clics) annule tes changements sur ce chant et reprend la version publiée ; <b>⟳</b> à côté de la recherche met à jour toute la bibliothèque. C'est immédiat : les autres le reçoivent à leur prochain ⟳ (ou tout seuls dans les 6 h).</li>
          <li>Depuis une setlist : <b>↥ Biblio</b> (accueil) ou <b>↥ Enregistrer</b> / <b>☁️ Enregistrer et publier</b> (feuille MD).</li>
          <li><b>⬇ Importer</b> d'une autre bibliothèque (🌐 Explorer → un chant) : le chant entier, <b>⬇ Seulement cette version</b>, ou <b>⬇ Ajouter cette version</b> si tu l'as déjà. Il arrive « à publier ». Pareil depuis <b>📦 Mes anciens chants</b>.</li>
          <li><b>Partager, par personne</b> (🌐 Explorer → ta bibliothèque connectée) : tape un <b>Nom</b> puis <b>＋ 👤</b> (lecteur) ou <b>＋ 👑</b> (co-propriétaire, peut aussi modifier et publier) → un code pour cette personne, copié tout seul, à lui envoyer par WhatsApp. Elle le tape dans 🌐 Explorer → <b>＋ Code</b>. <b>📋</b> recopie un code. <b>🗑</b> (2 clics) retire l'accès à <b>cette personne seulement</b>, tout de suite. <b>👥 Connectés avant</b> = ceux qui étaient connectés avant le partage par code : 🗑 leur retire l'accès (donne-leur ensuite un code à chacun). Chez ceux qui perdent l'accès, la bibliothèque disparaît (leurs setlists restent) et l'app leur demande d'en choisir une autre.</li>
          <li><b>📬 n</b> : les suggestions reçues. <b>✓ Accepter</b> remplace le chant et le publie ; <b>✕</b> la refuse.</li>
        </ul>`],
      ['Créer sa bibliothèque, proposer une correction', `
        <ul>
          <li><b>⚙️ Réglages → 🌐 Bibliothèque</b> : écris <b>Ton nom</b> (il accompagne tes suggestions). <b>＋ Créer</b> : nom, église, langue, style → <b>OK</b> : elle est créée et tu y es connecté tout de suite. Aucun compte à créer.</li>
          <li><b>✎ Fiche</b> : changer nom, église, langue, style, description. <b>🗑 Supprimer</b> (dans ✎ Fiche, 2 clics) : seulement pour celui qui l'a créée. <b>🔑</b> copie ta <b>clé de propriétaire</b> : garde-la en lieu sûr (sur un autre ordinateur, tape-la dans 🌐 Explorer → ＋ Code pour retrouver tes droits).</li>
          <li>Pas propriétaire mais tu as trouvé une erreur ? Corrige le chant dans ta setlist, puis dans la feuille MD <b>↥ Biblio → ↗ Proposer au propriétaire</b> : il la reçoit tout de suite dans son 📬.</li>
        </ul>`],
      ['Les réglages', `
        <ul>
          <li><b>⚙️ Réglages</b> : son et volume du clic, voix guide (homme / femme, 1-2-3-4), percus et sons des drops, pad, sorties gauche / droite, décompte (2 mesures, 1 ou aucun).</li>
          <li>Ils valent pour toutes les setlists. Ce que tu changes pendant le live se retrouve ici.</li>
          <li><b>⟳ Mises à jour</b> (en haut) : l'app propose aussi elle-même les nouvelles versions ; « Voir les détails » montre ce qui a changé.</li>
        </ul>`]
    ]
  }
};

let which = localStorage.getItem('home:tuto') || 'live';
export function renderTuto() {
  const el = $('#tuto'); if (!el) return;
  const G = T[which] || T.live;
  el.innerHTML = `
  <div class="tuhead"><h2>📖 Tutoriel</h2><div class="tuswitch">${Object.entries(T).map(([k, x]) => `<button data-tu="${k}" class="${k === which ? 'primary' : ''}">${x.t}</button>`).join('')}</div>
   <p class="muted">${G.intro}</p></div>
  <nav class="tutoc">${G.steps.map((s, i) => `<a href="#tu${i}" data-go="${i}">${i + 1}. ${s[0]}</a>`).join('')}</nav>
  ${G.steps.map((s, i) => `<article class="tustep" id="tu${i}"><h3><span class="tun">${i + 1}</span>${s[0]}</h3>${s[1]}</article>`).join('')}
  <p class="muted tuver">Tutoriel à jour pour la version ${TUTO_VERSION} de l'app.</p>`;
  el.querySelectorAll('[data-tu]').forEach(b => b.onclick = () => { which = b.dataset.tu; localStorage.setItem('home:tuto', which); renderTuto(); el.scrollTop = 0; });
  el.querySelectorAll('[data-go]').forEach(a => a.onclick = e => { e.preventDefault(); const t = el.querySelector('#tu' + a.dataset.go); t && t.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
}
