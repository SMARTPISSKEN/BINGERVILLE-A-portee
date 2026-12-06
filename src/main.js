/* À portée · maquette de démonstration
 * Tout est enregistré dans le navigateur (localStorage). Aucune donnée n'est envoyée.
 * Les règles « côté serveur » de la vraie version sont dans supabase/schema.sql.
 */
(function () {
  "use strict";

  // ---------- Constantes ----------
  var STORE_KEY = "aportee.v1";
  var DAY = 24 * 60 * 60 * 1000;
  var LIMITS = { title: 80, description: 1000, phone: 20, name: 40, report: 500 };

  var CATEGORIES = {
    emploi: { label: "Emploi", icon: "💼", hint: "Petits boulots, postes" },
    aide: { label: "Aide à domicile", icon: "🏠", hint: "Ménage, garde, cuisine" },
    logement: { label: "Logement en location", icon: "🔑", hint: "Maisons, studios" },
    service: { label: "Service", icon: "🛠️", hint: "Réparation, cours, couture" }
  };
  var DIRECTIONS = {
    offer: { label: "Je propose", badge: "badge-offer" },
    request: { label: "Je recherche", badge: "badge-request" }
  };
  // Liste à vérifier avec des habitants avant le lancement.
  var QUARTIERS = [
    "Centre-ville (Mairie)", "Abatta", "Achokoi", "Adjamé-Bingerville", "Akandjé",
    "Akouai-Santai", "Anan", "Bregbo", "Cité Feh Kessé", "Gbagba", "Santé", "Autre quartier"
  ];
  var UNITS = {
    heure: "par heure", jour: "par jour", semaine: "par semaine", mois: "par mois",
    mission: "par mission", discuter: "à discuter"
  };
  var PLANS = {
    free: { label: "Gratuit · annonce standard", weeks: 0 },
    w1: { label: "Mise en avant 1 semaine", weeks: 1 },
    w2: { label: "Mise en avant 2 semaines", weeks: 2 },
    w3: { label: "Mise en avant 3 semaines", weeks: 3 }
  };
  var STATUS = {
    pending: "En attente de vérification",
    approved: "Publiée",
    rejected: "Refusée",
    hidden: "Masquée par la modération",
    expired: "Expirée",
    withdrawn: "Retirée par l'annonceur"
  };
  var PROMO_STATUS = {
    none: "Aucune",
    pending_payment: "Choisie, paiement non disponible (démo)",
    active: "Active",
    expired: "Terminée",
    cancelled: "Annulée"
  };
  var REPORT_REASONS = {
    arnaque: "Arnaque possible",
    expiree: "Annonce expirée",
    inapproprie: "Contenu inapproprié",
    autre: "Autre"
  };

  // ---------- Utilitaires ----------
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function now() { return Date.now(); }
  var dateFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  function fmtDate(ts) { return ts ? dateFmt.format(new Date(ts)) : "—"; }
  function fmtMoney(n) { return new Intl.NumberFormat("fr-FR").format(n) + " FCFA"; }
  function toDateInput(ts) { var d = new Date(ts); return d.toISOString().slice(0, 10); }
  function fromDateInput(v) { var d = new Date(v + "T23:59:00"); return isNaN(d) ? null : d.getTime(); }
  function ago(ts) {
    var d = Math.floor((now() - ts) / DAY);
    if (d <= 0) return "aujourd'hui";
    if (d === 1) return "hier";
    return "il y a " + d + " jours";
  }
  // Repère un numéro de téléphone glissé dans un texte libre (8 chiffres ou plus).
  function containsPhone(text) { return /(\+?\d[\s.\-]?){8,}/.test(text || ""); }

  // ---------- Stockage ----------
  var state;
  function demoListings() {
    var t = now();
    function L(o) {
      return Object.assign({
        id: uid(), ownerId: "demo", isDemo: true, status: "approved",
        createdAt: t, expiresAt: t + 30 * DAY, plan: "free", promoStatus: "none",
        promoStart: null, promoEnd: null, amount: null, unit: null,
        contact: { consent: false, phone: "", whatsapp: false }
      }, o);
    }
    return [
      L({ title: "Je recherche un emploi de vendeur ou vendeuse en boutique",
          category: "emploi", direction: "request", quartier: "Akandjé",
          description: "Annonce fictive pour la démonstration.\nJeune adulte disponible du lundi au samedi, habitué·e à l'accueil des clients et à la caisse. Cherche un poste en boutique ou en supermarché à Bingerville.",
          amount: null, unit: "discuter", createdAt: t - 1 * DAY }),
      L({ title: "Famille recherche une aide ménagère deux jours par semaine",
          category: "aide", direction: "request", quartier: "Cité Feh Kessé",
          description: "Annonce fictive pour la démonstration.\nRecherche une personne sérieuse pour le ménage et le repassage, le mardi et le vendredi matin. Conditions à discuter lors d'un premier échange.",
          amount: 5000, unit: "jour", createdAt: t - 2 * DAY }),
      L({ title: "Réparation de téléphones et petits appareils",
          category: "service", direction: "offer", quartier: "Centre-ville (Mairie)",
          description: "Annonce fictive pour la démonstration.\nChangement d'écran, de batterie et de connecteur de charge. Devis gratuit avant toute réparation.",
          amount: 2000, unit: "mission", createdAt: t - 3 * DAY,
          plan: "w1", promoStatus: "active", promoStart: t - 3 * DAY, promoEnd: t + 4 * DAY }),
      L({ title: "Maison 2 pièces à louer près du marché",
          category: "logement", direction: "offer", quartier: "Gbagba",
          description: "Annonce fictive pour la démonstration.\nMaison de deux pièces avec cour commune, eau et électricité. Visite obligatoire avant tout paiement. L'adresse exacte est donnée seulement après un premier contact.",
          amount: 60000, unit: "mois", createdAt: t - 5 * DAY }),
      L({ title: "Cours de soutien en mathématiques (collège)",
          category: "service", direction: "offer", quartier: "Abatta",
          description: "Annonce fictive pour la démonstration.\nCours le mercredi après-midi et le samedi, dans un lieu public ou au domicile de l'élève en présence d'un parent.",
          amount: 1500, unit: "heure", createdAt: t - 6 * DAY }),
      L({ title: "Commerce recherche un livreur à moto",
          category: "emploi", direction: "offer", quartier: "Adjamé-Bingerville",
          description: "Annonce fictive pour la démonstration.\nLivraisons dans Bingerville en fin de journée. Permis exigé. Aucun frais demandé au candidat.",
          amount: null, unit: "discuter", createdAt: t - 8 * DAY })
    ];
  }
  function defaultState() {
    return {
      listings: demoListings(), favorites: {}, reports: [], user: null,
      modMode: false, settings: { defaultExpiryDays: 30 }
    };
  }
  function load() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      state = raw ? JSON.parse(raw) : defaultState();
      if (!state || !Array.isArray(state.listings)) state = defaultState();
    } catch (e) {
      state = defaultState();
    }
    expireOld();
  }
  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      toast("Impossible d'enregistrer sur cet appareil. Vérifiez l'espace de stockage puis réessayez.", true);
      return false;
    }
  }
  function expireOld() {
    var t = now(), changed = false;
    state.listings.forEach(function (l) {
      if (l.status === "approved" && l.expiresAt < t) { l.status = "expired"; changed = true; }
      if (l.promoStatus === "active" && l.promoEnd && l.promoEnd < t) { l.promoStatus = "expired"; changed = true; }
    });
    if (changed) save();
  }

  // Règle centrale : seules les annonces approuvées et non expirées sont publiques.
  function isPublic(l) { return l.status === "approved" && l.expiresAt > now(); }
  function isFeatured(l) { return l.promoStatus === "active" && l.promoEnd > now(); }
  function findListing(id) { return state.listings.find(function (l) { return l.id === id; }); }
  function isOwner(l) { return state.user && l.ownerId === state.user.id; }
  function favs() { return state.user ? (state.favorites[state.user.id] || []) : []; }

  // ---------- Interface commune ----------
  var main = document.getElementById("main");
  var toastTimer;
  function toast(msg, isError) {
    var el = document.getElementById("toast");
    el.textContent = msg;
    el.className = "toast" + (isError ? " error" : "");
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 3800);
  }
  function go(hash) { location.hash = hash; }

  function badges(l, withStatus) {
    var b = [];
    if (l.isDemo) b.push('<span class="badge badge-demo">Démo</span>');
    b.push('<span class="badge ' + DIRECTIONS[l.direction].badge + '">' + DIRECTIONS[l.direction].label + "</span>");
    b.push('<span class="badge">' + CATEGORIES[l.category].label + "</span>");
    if (isFeatured(l)) b.push('<span class="badge badge-featured">Mise en avant</span>');
    if (withStatus) b.push('<span class="badge badge-' + l.status + '">' + STATUS[l.status] + "</span>");
    return '<div class="badges">' + b.join("") + "</div>";
  }
  function priceText(l) {
    if (l.amount != null && l.amount !== "") {
      return fmtMoney(l.amount) + (l.unit && l.unit !== "discuter" ? " " + UNITS[l.unit] : "");
    }
    if (l.unit === "discuter") return "Prix à discuter";
    return "Prix non indiqué";
  }
  function favButton(l) {
    var on = favs().indexOf(l.id) !== -1;
    return '<button type="button" class="fav-btn" data-fav="' + esc(l.id) + '" aria-pressed="' + on +
      '" aria-label="' + (on ? "Retirer des favoris" : "Ajouter aux favoris") + '">' + (on ? "♥" : "♡") + "</button>";
  }
  function card(l, opts) {
    opts = opts || {};
    return '<article class="card' + (isFeatured(l) ? " featured" : "") + '">' +
      '<div class="card-head"><div>' + badges(l, opts.status) +
      '<h3><a href="#/annonce/' + esc(l.id) + '">' + esc(l.title) + "</a></h3></div>" +
      (opts.noFav ? "" : favButton(l)) + "</div>" +
      '<p class="price">' + esc(priceText(l)) + "</p>" +
      '<div class="meta"><span>📍 ' + esc(l.quartier) + "</span><span>🗓 " + esc(ago(l.createdAt)) + "</span></div>" +
      (opts.actions || "") + "</article>";
  }
  function emptyState(icon, title, text, action) {
    return '<div class="empty"><div class="big" aria-hidden="true">' + icon + "</div><h2>" + esc(title) +
      "</h2><p>" + esc(text) + "</p>" + (action || "") + "</div>";
  }
  function needAccount(reason) {
    return '<div class="panel"><h1>Connexion nécessaire</h1><p>' + esc(reason) +
      '</p><p class="hint">Consulter les annonces reste gratuit et ne demande pas de compte.</p>' +
      '<a class="btn" href="#/compte">Se connecter ou créer un compte</a></div>';
  }
  function safetyReminder() {
    return '<div class="notice notice-warn"><strong>Prudence :</strong> ne payez jamais pour obtenir un emploi, ' +
      "vérifiez les détails avant de vous déplacer, et rencontrez l'annonceur dans un lieu public, accompagné d'un adulte de confiance si nécessaire. " +
      '<a href="#/securite">Lire les conseils</a></div>';
  }

  // ---------- Pages ----------
  function viewHome() {
    var list = state.listings.filter(isPublic).sort(sortBy("date")).slice(0, 6);
    var cats = Object.keys(CATEGORIES).map(function (k) {
      var c = CATEGORIES[k];
      return '<a class="cat" href="#/annonces?cat=' + k + '"><span aria-hidden="true">' + c.icon +
        "</span><strong>" + c.label + "</strong><small>" + c.hint + "</small></a>";
    }).join("");
    return '<section class="hero"><h1>Les annonces de Bingerville, à portée de main</h1>' +
      "<p>Emplois, aide à domicile, services et logements en location, proposés ou recherchés par des habitants. " +
      "Consultation gratuite, sans compte. Chaque annonce est relue avant d'être publiée.</p>" +
      '<form class="searchbar" role="search" data-form="home-search">' +
      '<label for="home-q" class="skip">Rechercher</label>' +
      '<input id="home-q" type="search" name="q" placeholder="Ex. ménage, livreur, maison…" autocomplete="off">' +
      '<button class="btn" type="submit">Chercher</button></form></section>' +
      '<h2>Catégories</h2><div class="categories">' + cats + "</div>" +
      '<div class="card-head"><h2>Annonces récentes</h2><a href="#/annonces">Tout voir</a></div>' +
      (list.length ? '<div class="grid">' + list.map(function (l) { return card(l); }).join("") + "</div>"
        : emptyState("📭", "Aucune annonce pour le moment", "Revenez bientôt ou déposez la première annonce.", '<a class="btn" href="#/deposer">Déposer une annonce</a>')) +
      '<div class="panel" style="margin-top:1rem"><h2>Vous avez quelque chose à proposer ou à chercher ?</h2>' +
      "<p>Déposez une annonce gratuite. Elle sera publiée après vérification.</p>" +
      '<a class="btn btn-accent" href="#/deposer">Déposer une annonce</a></div>';
  }

  function sortBy(key) {
    return function (a, b) {
      var fa = isFeatured(a) ? 1 : 0, fb = isFeatured(b) ? 1 : 0;
      if (fa !== fb) return fb - fa; // les annonces mises en avant passent en premier
      if (key === "prix-asc" || key === "prix-desc") {
        var pa = a.amount == null ? null : Number(a.amount), pb = b.amount == null ? null : Number(b.amount);
        if (pa == null && pb == null) return b.createdAt - a.createdAt;
        if (pa == null) return 1;
        if (pb == null) return -1;
        return key === "prix-asc" ? pa - pb : pb - pa;
      }
      return b.createdAt - a.createdAt;
    };
  }
  function normalize(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  }

  function viewResults(params) {
    var q = params.get("q") || "", cat = params.get("cat") || "", dir = params.get("dir") || "",
      quartier = params.get("quartier") || "", tri = params.get("tri") || "date";
    function opt(val, label, cur) { return '<option value="' + esc(val) + '"' + (val === cur ? " selected" : "") + ">" + esc(label) + "</option>"; }
    var catOpts = opt("", "Toutes", cat) + Object.keys(CATEGORIES).map(function (k) { return opt(k, CATEGORIES[k].label, cat); }).join("");
    var dirOpts = opt("", "Tout", dir) + opt("offer", "Je propose", dir) + opt("request", "Je recherche", dir);
    var qOpts = opt("", "Tous les quartiers", quartier) + QUARTIERS.map(function (k) { return opt(k, k, quartier); }).join("");
    var triOpts = opt("date", "Plus récentes", tri) + opt("prix-asc", "Prix croissant", tri) + opt("prix-desc", "Prix décroissant", tri);

    return '<h1>Annonces</h1>' +
      '<form class="filters" data-form="filters" role="search">' +
      '<div class="full"><label for="f-q">Recherche</label><input id="f-q" type="search" name="q" value="' + esc(q) + '" placeholder="Mot-clé : ménage, studio, couture…"></div>' +
      '<div><label for="f-cat">Catégorie</label><select id="f-cat" name="cat">' + catOpts + "</select></div>" +
      '<div><label for="f-dir">Type</label><select id="f-dir" name="dir">' + dirOpts + "</select></div>" +
      '<div><label for="f-quartier">Quartier</label><select id="f-quartier" name="quartier">' + qOpts + "</select></div>" +
      '<div><label for="f-tri">Trier</label><select id="f-tri" name="tri">' + triOpts + "</select></div>" +
      "</form>" +
      '<div id="results" aria-live="polite"><div class="grid"><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div></div></div>';
  }
  function renderResults(params) {
    var q = normalize(params.get("q")), cat = params.get("cat") || "", dir = params.get("dir") || "",
      quartier = params.get("quartier") || "", tri = params.get("tri") || "date";
    var words = q.split(/\s+/).filter(Boolean);
    var list = state.listings.filter(isPublic).filter(function (l) {
      if (cat && l.category !== cat) return false;
      if (dir && l.direction !== dir) return false;
      if (quartier && l.quartier !== quartier) return false;
      if (!words.length) return true;
      var hay = normalize([l.title, l.description, CATEGORIES[l.category].label, l.quartier].join(" "));
      return words.every(function (w) { return hay.indexOf(w) !== -1; });
    }).sort(sortBy(tri));
    var box = document.getElementById("results");
    if (!box) return;
    if (!list.length) {
      box.innerHTML = emptyState("🔍", "Aucune annonce ne correspond", "Essayez un autre mot, un autre quartier ou retirez un filtre.",
        '<a class="btn btn-outline" href="#/annonces">Effacer les filtres</a>');
      return;
    }
    box.innerHTML = '<p class="result-count">' + list.length + " annonce" + (list.length > 1 ? "s" : "") + "</p>" +
      '<div class="grid">' + list.map(function (l) { return card(l); }).join("") + "</div>";
  }

  function viewDetail(id) {
    var l = findListing(id);
    // Une annonce non publique n'est visible que par son auteur ou la modération.
    if (!l || (!isPublic(l) && !isOwner(l) && !state.modMode)) {
      return emptyState("🚫", "Annonce introuvable", "Elle a peut-être été retirée, a expiré ou attend encore sa vérification.", '<a class="btn" href="#/annonces">Voir les annonces</a>');
    }
    var privateView = !isPublic(l);
    var contact;
    if (l.contact && l.contact.consent && l.contact.phone) {
      var digits = l.contact.phone.replace(/[^\d+]/g, "");
      var wa = digits.replace(/^\+/, "");
      contact = '<p>L\'annonceur a accepté d\'afficher ce numéro : <strong>' + esc(l.contact.phone) + "</strong></p>" +
        '<div class="actions"><a class="btn" href="tel:' + esc(digits) + '">Appeler</a>' +
        (l.contact.whatsapp ? '<a class="btn btn-outline" href="https://wa.me/' + esc(wa) + '" target="_blank" rel="noopener">Écrire sur WhatsApp</a>' : "") + "</div>";
    } else {
      contact = "<p>Cet annonceur n'a pas rendu de numéro public. " +
        (l.isDemo ? "Il s'agit d'une annonce de démonstration : il n'y a personne à contacter." :
          "Dans la version en ligne, la demande de contact sera transmise par l'équipe de modération.") + "</p>";
    }
    return '<a class="back" href="javascript:history.back()">← Retour</a>' +
      (privateView ? '<div class="notice notice-warn">Cette annonce n\'est pas visible du public. Statut : <strong>' + esc(STATUS[l.status]) + "</strong>.</div>" : "") +
      '<article class="panel detail">' +
      '<div class="card-head"><div>' + badges(l, privateView) + "<h1>" + esc(l.title) + "</h1></div>" + favButton(l) + "</div>" +
      '<p class="price">' + esc(priceText(l)) + "</p>" +
      "<dl>" +
      "<dt>Catégorie</dt><dd>" + esc(CATEGORIES[l.category].label) + "</dd>" +
      "<dt>Type</dt><dd>" + esc(DIRECTIONS[l.direction].label) + "</dd>" +
      "<dt>Quartier</dt><dd>" + esc(l.quartier) + "</dd>" +
      "<dt>Publiée le</dt><dd>" + esc(fmtDate(l.createdAt)) + "</dd>" +
      "<dt>Valable jusqu'au</dt><dd>" + esc(fmtDate(l.expiresAt)) + "</dd>" +
      (isFeatured(l) ? "<dt>Mise en avant</dt><dd>du " + esc(fmtDate(l.promoStart)) + " au " + esc(fmtDate(l.promoEnd)) + "</dd>" : "") +
      "</dl>" +
      '<h2>Description</h2><p class="desc">' + esc(l.description) + "</p>" +
      (l.category === "logement" ? '<div class="notice notice-warn"><strong>Logement :</strong> visitez toujours le logement avant de verser une avance ou une caution, et demandez un reçu.</div>' : "") +
      '<h2>Contact</h2>' + contact +
      "</article>" + safetyReminder() +
      '<div class="actions"><a class="btn btn-danger" href="#/signaler/' + esc(l.id) + '">⚑ Signaler cette annonce</a>' +
      (isOwner(l) ? '<a class="btn btn-outline" href="#/modifier/' + esc(l.id) + '">Modifier</a>' : "") + "</div>";
  }

  function viewAccount() {
    if (state.user) {
      var u = state.user;
      return '<div class="panel"><h1>Mon compte</h1>' +
        "<p>Connecté·e en tant que <strong>" + esc(u.name || "Utilisateur") + "</strong> (" + esc(accountTypeLabel(u.accountType)) + ").</p>" +
        (u.isMinor ? '<div class="notice notice-warn">Compte d\'une personne de moins de 18 ans : votre numéro ne pourra pas être affiché publiquement. Faites-vous accompagner par un adulte de confiance pour tout contact ou rendez-vous.</div>' : "") +
        '<div class="actions"><a class="btn" href="#/mes-annonces">Mes annonces</a><a class="btn btn-outline" href="#/favoris">Mes favoris</a>' +
        '<button class="btn btn-danger" type="button" data-action="logout">Se déconnecter</button></div></div>' +
        '<div class="panel"><h2>Supprimer mes données</h2><p>Efface votre compte de démonstration, vos annonces et vos favoris sur cet appareil.</p>' +
        '<button class="btn btn-danger" type="button" data-action="delete-account">Supprimer mon compte</button></div>';
    }
    return '<div class="panel"><h1>Créer un compte ou se connecter</h1>' +
      '<div class="notice notice-info">Un compte sert uniquement à <strong>déposer une annonce</strong> et à <strong>enregistrer des favoris</strong>. ' +
      "Dans cette démonstration, le compte reste sur votre appareil et aucun mot de passe n'est demandé.</div>" +
      '<form data-form="account" novalidate>' +
      '<div class="field"><label for="a-name">Nom affiché <span class="hint">Facultatif. Un prénom ou un surnom suffit.</span></label>' +
      '<input id="a-name" type="text" name="name" maxlength="' + LIMITS.name + '" autocomplete="nickname"></div>' +
      '<fieldset><legend>Vous êtes</legend>' +
      '<label class="check"><input type="radio" name="accountType" value="particulier" checked> Particulier</label>' +
      '<label class="check"><input type="radio" name="accountType" value="commerce"> Commerce ou petite entreprise</label>' +
      '<label class="check"><input type="radio" name="accountType" value="etudiant"> Élève ou étudiant·e</label></fieldset>' +
      '<fieldset><legend>Votre âge</legend>' +
      '<label class="check"><input type="radio" name="age" value="adult" checked> J\'ai 18 ans ou plus</label>' +
      '<label class="check"><input type="radio" name="age" value="minor"> J\'ai moins de 18 ans</label>' +
      '<span class="hint">Nous ne demandons ni date de naissance, ni école, ni pièce d\'identité.</span></fieldset>' +
      '<button class="btn btn-block" type="submit">Continuer</button></form></div>';
  }
  function accountTypeLabel(t) {
    return { particulier: "particulier", commerce: "commerce", etudiant: "élève ou étudiant·e" }[t] || "particulier";
  }

  function viewForm(id) {
    if (!state.user) return needAccount("Pour déposer ou modifier une annonce, il faut un compte.");
    var l = id ? findListing(id) : null;
    if (id && (!l || !isOwner(l))) {
      return emptyState("🚫", "Modification impossible", "Vous ne pouvez modifier que vos propres annonces.", '<a class="btn" href="#/mes-annonces">Mes annonces</a>');
    }
    l = l || { title: "", description: "", category: "", direction: "", quartier: "", amount: null, unit: "", plan: "free", contact: { consent: false, phone: "", whatsapp: false } };
    var minor = state.user.isMinor;
    function sel(name, map, cur, placeholder) {
      return '<select id="l-' + name + '" name="' + name + '" required><option value="">' + placeholder + "</option>" +
        Object.keys(map).map(function (k) {
          var label = typeof map[k] === "string" ? map[k] : map[k].label;
          return '<option value="' + k + '"' + (k === cur ? " selected" : "") + ">" + esc(label) + "</option>";
        }).join("") + "</select>";
    }
    var quartierOpts = '<option value="">Choisir…</option>' + QUARTIERS.map(function (q) {
      return '<option' + (q === l.quartier ? " selected" : "") + ">" + esc(q) + "</option>";
    }).join("");
    var start = now();
    var plans = Object.keys(PLANS).map(function (k) {
      var p = PLANS[k];
      var detail = p.weeks
        ? "Du " + fmtDate(start) + " au " + fmtDate(start + p.weeks * 7 * DAY) + " après approbation.<br><span class=\"price-tbd\">Prix à définir</span>"
        : "Visible gratuitement jusqu'à la date d'expiration.";
      return '<label class="plan"><input type="radio" name="plan" value="' + k + '"' + ((l.plan || "free") === k ? " checked" : "") + (id ? " disabled" : "") + ">" +
        "<span><strong>" + esc(p.label) + "</strong><span class=\"hint\">" + detail + "</span></span></label>";
    }).join("");

    return '<h1>' + (id ? "Modifier l'annonce" : "Déposer une annonce") + "</h1>" +
      '<div class="notice notice-info">Votre annonce sera <strong>vérifiée par un modérateur</strong> avant d\'être visible. ' +
      (id ? "Toute modification la remet en attente de vérification." : "") + "</div>" +
      '<form data-form="listing" data-id="' + esc(id || "") + '" novalidate>' +
      '<div class="row2"><div class="field"><label for="l-direction">Vous…</label>' + sel("direction", DIRECTIONS, l.direction, "Choisir…") + "</div>" +
      '<div class="field"><label for="l-category">Catégorie</label>' + sel("category", CATEGORIES, l.category, "Choisir…") + "</div></div>" +
      '<div class="field"><label for="l-title">Titre</label><input id="l-title" type="text" name="title" maxlength="' + LIMITS.title + '" value="' + esc(l.title) + '" required placeholder="Ex. Je propose des cours de couture">' +
      '<div class="counter" data-counter="title"></div></div>' +
      '<div class="field"><label for="l-description">Description <span class="hint">N\'écrivez pas de numéro de téléphone ni d\'adresse exacte ici.</span></label>' +
      '<textarea id="l-description" name="description" maxlength="' + LIMITS.description + '" required>' + esc(l.description) + "</textarea>" +
      '<div class="counter" data-counter="description"></div></div>' +
      '<div class="field"><label for="l-quartier">Quartier <span class="hint">Seulement le quartier, jamais l\'adresse de votre domicile.</span></label>' +
      '<select id="l-quartier" name="quartier" required>' + quartierOpts + "</select></div>" +
      '<div class="row2"><div class="field"><label for="l-amount">Prix, loyer ou rémunération <span class="hint">Facultatif, en FCFA</span></label>' +
      '<input id="l-amount" type="number" name="amount" min="0" max="100000000" step="500" inputmode="numeric" value="' + esc(l.amount == null ? "" : l.amount) + '"></div>' +
      '<div class="field"><label for="l-unit">Unité <span class="hint">Facultatif</span></label>' +
      '<select id="l-unit" name="unit"><option value="">—</option>' + Object.keys(UNITS).map(function (k) {
        return '<option value="' + k + '"' + (k === l.unit ? " selected" : "") + ">" + UNITS[k] + "</option>";
      }).join("") + "</select></div></div>" +
      '<fieldset><legend>Contact (facultatif)</legend>' +
      (minor
        ? "<p>Comme vous avez moins de 18 ans, aucun numéro ne sera affiché publiquement. Les demandes de contact passeront par la modération.</p>"
        : "<p>Par défaut, <strong>aucun numéro n'est affiché</strong>. Si vous le souhaitez, vous pouvez rendre un numéro visible.</p>" +
          '<label class="check"><input type="checkbox" name="consent" data-toggle="contact-fields"' + (l.contact.consent ? " checked" : "") + "> " +
          "J'accepte que ce numéro soit <strong>visible par tous les visiteurs</strong> du site.</label>" +
          '<div id="contact-fields"' + (l.contact.consent ? "" : " hidden") + ">" +
          '<div class="field"><label for="l-phone">Numéro à afficher</label><input id="l-phone" type="tel" name="phone" maxlength="' + LIMITS.phone + '" value="' + esc(l.contact.phone) + '" placeholder="+225 …" autocomplete="tel"></div>' +
          '<label class="check"><input type="checkbox" name="whatsapp"' + (l.contact.whatsapp ? " checked" : "") + "> Ce numéro est joignable sur WhatsApp</label></div>") +
      "</fieldset>" +
      '<fieldset><legend>Visibilité</legend><div class="plans">' + plans + "</div>" +
      '<p class="hint" style="margin-top:.6rem">La consultation reste gratuite pour tout le monde. ' +
      (id ? "Le forfait ne peut pas être changé après le dépôt." : "Dans cette démonstration, <strong>aucun paiement n'est demandé ni possible</strong> : une mise en avant choisie reste « en attente de paiement » et l'annonce s'affiche comme une annonce standard.") +
      "</p></fieldset>" +
      '<div class="notice notice-danger">Ne donnez jamais de numéro de pièce d\'identité, de coordonnées bancaires, de mot de passe ou de code Mobile Money.</div>' +
      '<label class="check field"><input type="checkbox" name="rules" required> J\'ai lu les <a href="#/conditions" target="_blank">conditions d\'utilisation</a> et mon annonce est honnête.</label>' +
      '<div id="form-errors" role="alert"></div>' +
      '<button class="btn btn-accent btn-block" type="submit">' + (id ? "Enregistrer et renvoyer en vérification" : "Envoyer pour vérification") + "</button></form>";
  }

  // Validation : dans la version en ligne, ces mêmes règles sont aussi appliquées par la base (voir schema.sql).
  function validateListing(data) {
    var errors = {};
    if (!DIRECTIONS[data.direction]) errors.direction = "Indiquez si vous proposez ou recherchez.";
    if (!CATEGORIES[data.category]) errors.category = "Choisissez une catégorie.";
    if (data.title.length < 5) errors.title = "Le titre doit faire au moins 5 caractères.";
    if (data.title.length > LIMITS.title) errors.title = "Le titre est trop long.";
    if (data.description.length < 20) errors.description = "Décrivez votre annonce en au moins 20 caractères.";
    if (data.description.length > LIMITS.description) errors.description = "La description est trop longue.";
    if (containsPhone(data.title) || containsPhone(data.description)) {
      errors.description = "Retirez le numéro de téléphone du texte. Utilisez la partie « Contact » si vous voulez l'afficher.";
    }
    if (QUARTIERS.indexOf(data.quartier) === -1) errors.quartier = "Choisissez un quartier.";
    if (data.amount != null && (isNaN(data.amount) || data.amount < 0 || data.amount > 100000000)) errors.amount = "Montant invalide.";
    if (data.unit && !UNITS[data.unit]) errors.unit = "Unité invalide.";
    if (!PLANS[data.plan]) errors.plan = "Choisissez une visibilité.";
    if (data.contact.consent) {
      var digits = data.contact.phone.replace(/\D/g, "");
      if (digits.length < 8 || digits.length > 15) errors.phone = "Numéro invalide, ou décochez l'affichage du contact.";
    }
    if (!data.rules) errors.rules = "Cochez la case pour confirmer.";
    return errors;
  }

  function viewMine() {
    if (!state.user) return needAccount("Connectez-vous pour voir et gérer vos annonces.");
    var mine = state.listings.filter(isOwner).sort(function (a, b) { return b.createdAt - a.createdAt; });
    if (!mine.length) return "<h1>Mes annonces</h1>" + emptyState("📝", "Vous n'avez pas encore d'annonce", "Déposez une annonce gratuite. Elle sera vérifiée avant publication.", '<a class="btn btn-accent" href="#/deposer">Déposer une annonce</a>');
    return "<h1>Mes annonces</h1>" + '<div class="grid">' + mine.map(function (l) {
      var promo = l.plan !== "free"
        ? '<p class="hint">' + esc(PLANS[l.plan].label) + " · " + esc(PROMO_STATUS[l.promoStatus] || "") +
          (l.promoStart ? " · prévue du " + esc(fmtDate(l.promoStart)) + " au " + esc(fmtDate(l.promoEnd)) : "") + "</p>" : "";
      var acts = l.status === "withdrawn" ? "" :
        '<div class="actions" style="position:relative;z-index:2"><a class="btn btn-sm btn-outline" href="#/modifier/' + esc(l.id) + '">Modifier</a>' +
        '<button class="btn btn-sm btn-danger" type="button" data-withdraw="' + esc(l.id) + '">Retirer</button></div>';
      return card(l, { status: true, noFav: true, actions: promo + acts });
    }).join("") + "</div>";
  }

  function viewFavorites() {
    if (!state.user) return needAccount("Connectez-vous pour enregistrer des annonces en favoris.");
    var list = favs().map(findListing).filter(function (l) { return l && isPublic(l); });
    if (!list.length) return "<h1>Mes favoris</h1>" + emptyState("♡", "Aucun favori", "Touchez le cœur sur une annonce pour la retrouver ici.", '<a class="btn" href="#/annonces">Voir les annonces</a>');
    return "<h1>Mes favoris</h1>" + '<div class="grid">' + list.map(function (l) { return card(l); }).join("") + "</div>";
  }

  function viewReport(id) {
    var l = findListing(id);
    if (!l || !isPublic(l)) return emptyState("🚫", "Annonce introuvable", "Cette annonce n'est plus disponible.", '<a class="btn" href="#/annonces">Voir les annonces</a>');
    var reasons = Object.keys(REPORT_REASONS).map(function (k, i) {
      return '<label class="check"><input type="radio" name="reason" value="' + k + '"' + (i === 0 ? " checked" : "") + "> " + REPORT_REASONS[k] + "</label>";
    }).join("");
    return '<a class="back" href="#/annonce/' + esc(l.id) + '">← Retour à l\'annonce</a>' +
      '<div class="panel"><h1>Signaler une annonce</h1><p>Annonce : <strong>' + esc(l.title) + "</strong></p>" +
      '<form data-form="report" data-id="' + esc(l.id) + '" novalidate><fieldset><legend>Motif</legend>' + reasons + "</fieldset>" +
      '<div class="field"><label for="r-details">Explication <span class="hint">Facultatif. N\'indiquez pas d\'informations personnelles.</span></label>' +
      '<textarea id="r-details" name="details" maxlength="' + LIMITS.report + '"></textarea><div class="counter" data-counter="details"></div></div>' +
      '<p class="hint">Votre signalement n\'est visible que par l\'équipe de modération.</p>' +
      '<button class="btn btn-danger btn-block" type="submit">Envoyer le signalement</button></form></div>';
  }

  function viewModeration() {
    if (!state.modMode) {
      return '<div class="panel"><h1>Espace modérateur</h1>' +
        '<div class="notice notice-warn">Dans la version en ligne, cet espace est réservé aux comptes ayant le rôle <strong>modérateur</strong>, vérifié par la base de données. ' +
        "Ici, un bouton permet de l'essayer en démonstration.</div>" +
        '<button class="btn" type="button" data-action="mod-on">Activer le mode modérateur (démo)</button></div>';
    }
    var pending = state.listings.filter(function (l) { return l.status === "pending"; });
    var others = state.listings.filter(function (l) { return l.status !== "pending"; }).sort(function (a, b) { return b.createdAt - a.createdAt; });
    var openReports = state.reports.filter(function (r) { return r.status === "open"; });
    function item(l) {
      var btns = [];
      if (l.status !== "approved") btns.push('<button class="btn btn-sm" data-mod="approve" data-id="' + esc(l.id) + '">Approuver</button>');
      if (l.status === "pending") btns.push('<button class="btn btn-sm btn-danger" data-mod="reject" data-id="' + esc(l.id) + '">Refuser</button>');
      if (l.status === "approved") btns.push('<button class="btn btn-sm btn-outline" data-mod="hide" data-id="' + esc(l.id) + '">Masquer</button>');
      if (l.status === "approved") btns.push('<button class="btn btn-sm btn-outline" data-mod="expire" data-id="' + esc(l.id) + '">Marquer expirée</button>');
      var contactInfo = l.contact && l.contact.consent ? "Numéro public : " + esc(l.contact.phone) : "Pas de numéro public";
      return '<div class="mod-item">' + badges(l, true) +
        '<h3><a href="#/annonce/' + esc(l.id) + '">' + esc(l.title) + "</a></h3>" +
        '<p class="desc hint">' + esc(l.description.slice(0, 240)) + (l.description.length > 240 ? "…" : "") + "</p>" +
        '<div class="meta"><span>📍 ' + esc(l.quartier) + "</span><span>" + esc(priceText(l)) + "</span><span>" + contactInfo + "</span>" +
        (l.plan !== "free" ? "<span>" + esc(PLANS[l.plan].label) + " · " + esc(PROMO_STATUS[l.promoStatus]) + "</span>" : "") + "</div>" +
        '<div class="actions">' + btns.join("") +
        '<label class="hint" style="display:flex;align-items:center;gap:.4rem">Expire le <input type="date" style="width:auto" data-expiry="' + esc(l.id) + '" value="' + toDateInput(l.expiresAt) + '"></label></div></div>';
    }
    return '<h1>Espace modérateur <span class="badge badge-demo">Démo</span></h1>' +
      '<div class="actions" style="margin-bottom:1rem"><button class="btn btn-sm btn-outline" type="button" data-action="mod-off">Quitter le mode modérateur</button>' +
      '<button class="btn btn-sm btn-danger" type="button" data-action="reset-demo">Réinitialiser la démonstration</button></div>' +
      '<div class="panel"><h2>Réglage</h2><label for="m-days">Durée de validité par défaut d\'une annonce (jours)</label>' +
      '<input id="m-days" type="number" min="1" max="180" style="max-width:8rem" data-setting="defaultExpiryDays" value="' + esc(state.settings.defaultExpiryDays) + '">' +
      '<p class="hint">Les mises en avant payantes ne peuvent pas être activées ici : il faudra un vrai paiement confirmé par le serveur.</p></div>' +
      '<div class="panel"><h2>En attente (' + pending.length + ")</h2>" + (pending.length ? pending.map(item).join("") : "<p>Aucune annonce en attente.</p>") + "</div>" +
      '<div class="panel"><h2>Signalements ouverts (' + openReports.length + ")</h2>" + (openReports.length ? openReports.map(function (r) {
        var l = findListing(r.listingId);
        return '<div class="mod-item"><strong>' + esc(REPORT_REASONS[r.reason]) + "</strong> · " + esc(fmtDate(r.createdAt)) +
          "<p>" + (l ? '<a href="#/annonce/' + esc(l.id) + '">' + esc(l.title) + "</a>" : "Annonce supprimée") + "</p>" +
          (r.details ? '<p class="desc hint">' + esc(r.details) + "</p>" : "") +
          '<div class="actions"><button class="btn btn-sm" data-report-done="' + esc(r.id) + '">Marquer comme traité</button>' +
          (l && l.status === "approved" ? '<button class="btn btn-sm btn-outline" data-mod="hide" data-id="' + esc(l.id) + '">Masquer l\'annonce</button>' : "") + "</div></div>";
      }).join("") : "<p>Aucun signalement ouvert.</p>") + "</div>" +
      '<div class="panel"><h2>Toutes les annonces</h2>' + others.map(item).join("") + "</div>";
  }

  // ---------- Pages d'information ----------
  var DRAFT = '<div class="notice notice-warn">Texte de base à faire relire par un adulte de confiance et une personne qui connaît les règles locales avant le lancement.</div>';
  var PAGES = {
    "comment-ca-marche": "<h1>Comment ça marche</h1>" +
      "<p><strong>À portée</strong> est un tableau d'annonces locales pour Bingerville. Il met en relation des personnes qui proposent ou recherchent un emploi, une aide à domicile, un service ou un logement en location.</p>" +
      "<h2>Pour consulter</h2><ul><li>C'est gratuit et sans compte.</li><li>Cherchez par mot, catégorie, type (je propose / je recherche) et quartier.</li><li>Touchez une annonce pour voir les détails.</li></ul>" +
      "<h2>Pour publier</h2><ul><li>Créez un compte (particulier, commerce, élève ou étudiant·e).</li><li>Remplissez le formulaire. Le dépôt standard est gratuit.</li>" +
      "<li>Une personne de l'équipe vérifie l'annonce avant de la publier.</li><li>Vous pouvez modifier ou retirer votre annonce à tout moment.</li></ul>" +
      "<h2>Mise en avant</h2><p>Plus tard, il sera possible de mettre une annonce en avant pendant 1, 2 ou 3 semaines. Les prix et le moyen de paiement ne sont pas encore définis. Une mise en avant est activée seulement après un paiement confirmé.</p>" +
      "<h2>Ce que nous ne faisons pas</h2><p>Nous ne garantissons ni un emploi, ni un logement, ni l'honnêteté des annonceurs. Restez prudent et signalez toute annonce douteuse.</p>",
    securite: "<h1>Conseils de sécurité</h1>" + DRAFT +
      "<ul><li><strong>Ne payez jamais pour obtenir un emploi.</strong> Un vrai employeur ne demande pas de frais de dossier.</li>" +
      "<li>Pour un logement, <strong>visitez avant de payer</strong> et demandez un reçu pour toute somme versée.</li>" +
      "<li>Ne donnez jamais votre code Mobile Money, votre mot de passe, vos coordonnées bancaires ou une copie de votre pièce d'identité.</li>" +
      "<li>Vérifiez les détails avant de vous déplacer.</li>" +
      "<li>Rencontrez l'annonceur dans un <strong>lieu public</strong>, en journée, et prévenez un proche.</li>" +
      "<li>Si vous avez moins de 18 ans, faites-vous <strong>accompagner par un adulte de confiance</strong> et ne rencontrez jamais seul une personne inconnue.</li>" +
      "<li>Méfiez-vous d'une offre trop belle, d'une urgence inventée ou d'une demande d'argent à l'avance.</li>" +
      "<li>En cas de doute, utilisez le bouton <strong>Signaler</strong>.</li></ul>",
    confidentialite: "<h1>Confidentialité</h1>" + DRAFT +
      "<h2>Dans cette démonstration</h2><p>Tout est enregistré dans votre navigateur, sur cet appareil. Rien n'est envoyé sur Internet.</p>" +
      "<h2>Ce que nous collectons (version en ligne)</h2><ul><li>Un nom affiché facultatif et le type de compte.</li><li>Le contenu de vos annonces, vos favoris et vos signalements.</li>" +
      "<li>Un numéro de téléphone <strong>seulement si vous acceptez</strong> de l'afficher publiquement.</li></ul>" +
      "<h2>Ce que nous ne demandons jamais</h2><ul><li>Pièce d'identité, date de naissance, nom de l'école.</li><li>Coordonnées bancaires, mot de passe ou code Mobile Money.</li><li>Adresse de votre domicile.</li></ul>" +
      "<h2>Vos droits</h2><p>Vous pouvez modifier ou retirer vos annonces et supprimer votre compte depuis la page « Mon compte ».</p>",
    conditions: "<h1>Conditions d'utilisation</h1>" + DRAFT +
      "<ul><li>À portée est un service de mise en relation. Nous ne sommes pas partie aux accords entre utilisateurs.</li>" +
      "<li>Les annonces doivent être honnêtes, légales et concerner Bingerville ou ses environs.</li>" +
      "<li>Interdit : demander de l'argent pour un emploi, publier les informations d'une autre personne sans son accord, contenu insultant, discriminatoire ou sexuel.</li>" +
      "<li>Toute annonce est vérifiée avant publication et peut être refusée, masquée ou retirée.</li>" +
      "<li>Les annonces expirent automatiquement après une durée fixée par la modération.</li>" +
      "<li>La consultation est gratuite. Une mise en avant payante, quand elle existera, ne garantit aucun résultat.</li></ul>"
  };

  // ---------- Routeur ----------
  function parseHash() {
    var h = location.hash.replace(/^#\/?/, "");
    var qi = h.indexOf("?");
    var path = qi === -1 ? h : h.slice(0, qi);
    var params = new URLSearchParams(qi === -1 ? "" : h.slice(qi + 1));
    return { parts: path.split("/").filter(Boolean), params: params };
  }
  function render() {
    expireOld();
    var r = parseHash(), p = r.parts, html, after = null, tab = "";
    try {
      switch (p[0] || "") {
        case "": html = viewHome(); tab = "accueil"; break;
        case "annonces":
          html = viewResults(r.params); tab = "annonces";
          after = function () { setTimeout(function () { renderResults(r.params); }, 250); };
          break;
        case "annonce": html = viewDetail(p[1]); break;
        case "deposer": html = viewForm(null); tab = "deposer"; break;
        case "modifier": html = viewForm(p[1]); break;
        case "compte": html = viewAccount(); tab = "compte"; break;
        case "mes-annonces": html = viewMine(); tab = "compte"; break;
        case "favoris": html = viewFavorites(); tab = "favoris"; break;
        case "signaler": html = viewReport(p[1]); break;
        case "moderation": html = viewModeration(); break;
        default:
          html = PAGES[p[0]] ? '<div class="panel prose">' + PAGES[p[0]] + "</div>"
            : emptyState("🧭", "Page introuvable", "Cette page n'existe pas.", '<a class="btn" href="#/">Retour à l\'accueil</a>');
      }
    } catch (e) {
      console.error(e);
      html = emptyState("⚠️", "Une erreur est survenue", "Rechargez la page. Si le problème continue, réinitialisez la démonstration depuis l'espace modérateur.", '<a class="btn" href="#/">Accueil</a>');
    }
    main.innerHTML = html;
    document.querySelectorAll(".bottomnav a").forEach(function (a) { a.classList.toggle("active", a.dataset.tab === tab); });
    document.getElementById("nav-account").textContent = state.user ? "Mon compte" : "Se connecter";
    updateCounters();
    if (after) after();
    window.scrollTo(0, 0);
  }

  // ---------- Compteurs de caractères ----------
  function updateCounters() {
    main.querySelectorAll("[data-counter]").forEach(function (el) {
      var input = main.querySelector('[name="' + el.dataset.counter + '"]');
      if (!input) return;
      var left = input.maxLength - input.value.length;
      el.textContent = left + " caractère" + (left > 1 ? "s" : "") + " restant" + (left > 1 ? "s" : "");
      el.classList.toggle("low", left < 20);
    });
  }

  // ---------- Actions ----------
  function toggleFav(id) {
    if (!state.user) { toast("Connectez-vous pour enregistrer des favoris."); go("#/compte"); return; }
    var list = state.favorites[state.user.id] = favs().slice();
    var i = list.indexOf(id);
    if (i === -1) list.push(id); else list.splice(i, 1);
    if (save()) {
      toast(i === -1 ? "Ajoutée à vos favoris." : "Retirée de vos favoris.");
      main.querySelectorAll('[data-fav="' + CSS.escape(id) + '"]').forEach(function (b) {
        var on = i === -1;
        b.setAttribute("aria-pressed", on); b.textContent = on ? "♥" : "♡";
        b.setAttribute("aria-label", on ? "Retirer des favoris" : "Ajouter aux favoris");
      });
      if (parseHash().parts[0] === "favoris") render();
    }
  }

  function submitListing(form) {
    var fd = new FormData(form);
    var id = form.dataset.id;
    var existing = id ? findListing(id) : null;
    if (id && (!existing || !isOwner(existing))) { toast("Action refusée : ce n'est pas votre annonce.", true); return; }
    var amountRaw = String(fd.get("amount") || "").trim();
    var minor = state.user.isMinor;
    var data = {
      direction: fd.get("direction") || "", category: fd.get("category") || "",
      title: String(fd.get("title") || "").trim(), description: String(fd.get("description") || "").trim(),
      quartier: fd.get("quartier") || "", amount: amountRaw === "" ? null : Number(amountRaw),
      unit: fd.get("unit") || null, plan: existing ? existing.plan : (fd.get("plan") || "free"),
      contact: {
        consent: !minor && fd.get("consent") === "on",
        phone: minor ? "" : String(fd.get("phone") || "").trim(),
        whatsapp: !minor && fd.get("whatsapp") === "on"
      },
      rules: fd.get("rules") === "on"
    };
    if (!data.contact.consent) { data.contact.phone = ""; data.contact.whatsapp = false; }
    var errors = validateListing(data);
    form.querySelectorAll(".field").forEach(function (f) { f.classList.remove("invalid"); var e = f.querySelector(".error-text"); if (e) e.remove(); });
    var keys = Object.keys(errors);
    var box = form.querySelector("#form-errors");
    if (keys.length) {
      keys.forEach(function (k) {
        var input = form.querySelector('[name="' + k + '"]');
        var field = input && input.closest(".field");
        if (field) { field.classList.add("invalid"); field.insertAdjacentHTML("beforeend", '<div class="error-text">' + esc(errors[k]) + "</div>"); }
      });
      box.innerHTML = '<div class="notice notice-danger">Corrigez ' + (keys.length > 1 ? "les " + keys.length + " points signalés" : "le point signalé") + " : " +
        keys.map(function (k) { return esc(errors[k]); }).join(" ") + "</div>";
      var first = form.querySelector(".invalid input, .invalid select, .invalid textarea");
      if (first) first.focus();
      return;
    }
    delete data.rules;
    var t = now();
    if (existing) {
      // Une modification renvoie l'annonce en vérification. Le statut, le forfait et les dates restent hors de portée de l'annonceur.
      Object.assign(existing, data, { status: "pending", updatedAt: t });
    } else {
      var weeks = PLANS[data.plan].weeks;
      state.listings.push(Object.assign(data, {
        id: uid(), ownerId: state.user.id, isDemo: false, status: "pending",
        createdAt: t, expiresAt: t + state.settings.defaultExpiryDays * DAY,
        promoStatus: weeks ? "pending_payment" : "none",
        promoStart: weeks ? t : null, promoEnd: weeks ? t + weeks * 7 * DAY : null
      }));
    }
    if (save()) {
      toast(existing ? "Modifications enregistrées. L'annonce attend une nouvelle vérification." : "Annonce envoyée ! Elle sera visible après vérification.");
      go("#/mes-annonces");
    }
  }

  function submitAccount(form) {
    var fd = new FormData(form);
    var name = String(fd.get("name") || "").trim().slice(0, LIMITS.name);
    if (containsPhone(name)) { toast("Le nom affiché ne doit pas contenir de numéro.", true); return; }
    var type = fd.get("accountType");
    if (["particulier", "commerce", "etudiant"].indexOf(type) === -1) type = "particulier";
    state.user = { id: "u-" + uid(), name: name, accountType: type, isMinor: fd.get("age") === "minor", role: "user", createdAt: now() };
    if (save()) { toast("Compte créé sur cet appareil."); go("#/deposer"); }
  }

  function submitReport(form) {
    var fd = new FormData(form);
    var reason = fd.get("reason");
    if (!REPORT_REASONS[reason]) { toast("Choisissez un motif.", true); return; }
    var l = findListing(form.dataset.id);
    if (!l) { toast("Annonce introuvable.", true); return; }
    state.reports.push({
      id: uid(), listingId: l.id, reason: reason, details: String(fd.get("details") || "").trim().slice(0, LIMITS.report),
      createdAt: now(), status: "open", reporterId: state.user ? state.user.id : null
    });
    if (save()) { toast("Merci. Votre signalement a été transmis à la modération."); go("#/annonce/" + l.id); }
  }

  function moderate(action, id) {
    if (!state.modMode) { toast("Action réservée aux modérateurs.", true); return; }
    var l = findListing(id);
    if (!l) return;
    var map = { approve: "approved", reject: "rejected", hide: "hidden", expire: "expired" };
    l.status = map[action];
    if (action === "approve" && l.expiresAt < now()) l.expiresAt = now() + state.settings.defaultExpiryDays * DAY;
    if (save()) {
      toast({ approve: "Annonce approuvée et publiée.", reject: "Annonce refusée.", hide: "Annonce masquée.", expire: "Annonce marquée comme expirée." }[action]);
      render();
    }
  }

  // ---------- Écouteurs ----------
  document.addEventListener("click", function (e) {
    var t = e.target.closest("button, [data-fav]");
    if (!t) return;
    if (t.dataset.fav) { e.preventDefault(); toggleFav(t.dataset.fav); return; }
    if (t.dataset.withdraw) {
      var l = findListing(t.dataset.withdraw);
      if (l && isOwner(l)) { l.status = "withdrawn"; if (save()) { toast("Annonce retirée. Elle n'est plus visible."); render(); } }
      return;
    }
    if (t.dataset.mod) { moderate(t.dataset.mod, t.dataset.id); return; }
    if (t.dataset.reportDone) {
      var r = state.reports.find(function (x) { return x.id === t.dataset.reportDone; });
      if (r && state.modMode) { r.status = "resolved"; if (save()) { toast("Signalement traité."); render(); } }
      return;
    }
    switch (t.dataset.action) {
      case "logout": state.user = null; if (save()) { toast("Vous êtes déconnecté·e."); go("#/"); } break;
      case "delete-account":
        var uidToDelete = state.user.id;
        state.listings = state.listings.filter(function (x) { return x.ownerId !== uidToDelete; });
        delete state.favorites[uidToDelete];
        state.user = null;
        if (save()) { toast("Compte et données supprimés de cet appareil."); go("#/"); }
        break;
      case "mod-on": state.modMode = true; if (save()) render(); break;
      case "mod-off": state.modMode = false; if (save()) { toast("Mode modérateur désactivé."); render(); } break;
      case "reset-demo":
        state = defaultState();
        if (save()) { toast("Démonstration réinitialisée."); go("#/"); }
        break;
    }
  });

  document.addEventListener("submit", function (e) {
    var f = e.target;
    switch (f.dataset.form) {
      case "home-search":
        e.preventDefault();
        go("#/annonces?q=" + encodeURIComponent(new FormData(f).get("q") || ""));
        break;
      case "filters": e.preventDefault(); break;
      case "listing": e.preventDefault(); submitListing(f); break;
      case "account": e.preventDefault(); submitAccount(f); break;
      case "report": e.preventDefault(); submitReport(f); break;
    }
  });

  var filterTimer;
  function syncFilters(form) {
    var params = new URLSearchParams();
    new FormData(form).forEach(function (v, k) { if (v && !(k === "tri" && v === "date")) params.set(k, v); });
    var qs = params.toString();
    history.replaceState(null, "", "#/annonces" + (qs ? "?" + qs : ""));
    renderResults(params);
  }
  document.addEventListener("input", function (e) {
    var t = e.target;
    if (t.form && t.form.dataset.form === "filters") {
      clearTimeout(filterTimer);
      filterTimer = setTimeout(function () { syncFilters(t.form); }, 200);
    }
    if (t.name && main.querySelector('[data-counter="' + t.name + '"]')) updateCounters();
  });
  document.addEventListener("change", function (e) {
    var t = e.target;
    if (t.form && t.form.dataset.form === "filters" && t.tagName === "SELECT") syncFilters(t.form);
    if (t.dataset.toggle) {
      var box = document.getElementById(t.dataset.toggle);
      if (box) box.hidden = !t.checked;
    }
    if (t.dataset.expiry && state.modMode) {
      var l = findListing(t.dataset.expiry), ts = fromDateInput(t.value);
      if (l && ts) { l.expiresAt = ts; if (ts < now() && l.status === "approved") l.status = "expired"; if (save()) toast("Date d'expiration mise à jour."); }
    }
    if (t.dataset.setting && state.modMode) {
      var v = parseInt(t.value, 10);
      if (v >= 1 && v <= 180) { state.settings[t.dataset.setting] = v; if (save()) toast("Réglage enregistré."); }
      else toast("Entrez une durée entre 1 et 180 jours.", true);
    }
  });

  window.addEventListener("hashchange", render);
  window.addEventListener("storage", function (e) { if (e.key === STORE_KEY) { load(); render(); } });

  load();
  render();
})();
