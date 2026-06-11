const TICKET_COOLDOWN = 5 * 60 * 1000; //5minuta//
//const TICKET_COOLDOWN = 10 * 1000; //uslucaju testa

let ticketLock = false;

const loginBox = document.querySelector("#auth .box");
const registerBox = document.getElementById("registerBox");
const forgotScreen = document.getElementById("forgotScreen");
const title = document.getElementById("title");
const content = document.getElementById("content");
const accInfo = document.getElementById("accInfo");
const roleSearch = document.getElementById("roleSearch");
const auth = document.getElementById("auth");
const dashboard = document.getElementById("dashboard");

let currentUser = null;

/* USERS */
function getUsers(){
    return JSON.parse(localStorage.getItem("reb_users") || "[]");
}

function saveUsers(u){
    localStorage.setItem("reb_users", JSON.stringify(u));
}

/* REGISTER */
function register(){

    let u = document.getElementById("regUser").value.trim();
    let p = document.getElementById("regPass").value.trim();

    let users = getUsers();

    if(!u || !p){
        showToast("Fill all fields!", "error");
        return;
    }

    if(users.find(x => x.username.toLowerCase() === u.toLowerCase())){
        showToast("Username already exists!", "error");
        return;
    }

    let newUser = {
        username: u,
        password: p,
        role: "Member",
        warnings: 0,
        joined: new Date().toLocaleString()
    };

    users.push(newUser);
    saveUsers(users);

    showToast("Account created!", "success");
    showLogin();
}

/* LOGIN */
function login(){
    let u = document.getElementById("loginUser").value.trim();
    let p = document.getElementById("loginPass").value.trim();

    let users = getUsers();

    let user = users.find(x =>
        x.username.toLowerCase() === u.toLowerCase() &&
        x.password === p
    );

    if(!user){
        showToast("Wrong username or password!", "error");
        return;
    }

    currentUser = user;
    localStorage.setItem("reb_user", JSON.stringify(currentUser));

    start();
}

/* START */
let ticketInterval = null;

function start() {

    // 🔐 AUTH SWITCH
    document.getElementById("auth").classList.add("hidden");
    document.getElementById("dashboard").classList.remove("hidden");

    // 🔥 prevent duplicate interval
    if (ticketInterval) clearInterval(ticketInterval);

    ticketInterval = setInterval(updateTicketButton, 1000);
    updateTicketButton();

    // UI refs sigurnosno
    if (typeof auth !== "undefined") auth.classList.add("hidden");
    if (typeof dashboard !== "undefined") dashboard.classList.remove("hidden");

    // 🔥 LOAD USERS FROM DB
    let users = getUsers();

    // 🔥 SYNC USER (IMPORTANT FIX)
    let fullUser = users.find(u => u.username === currentUser.username);

    if (fullUser) {
        currentUser.role = fullUser.role || "Member";
    } else {
        currentUser.role = currentUser.role || "Member";
    }

    // 🔥 SAVE BACK (da permissions uvijek rade isto)
    localStorage.setItem("reb_user", JSON.stringify(currentUser));

    // 👤 ACCOUNT INFO
    accInfo.innerHTML = `
        <div style="display:flex; align-items:center; gap:15px;">
            
            <img src="${currentUser.avatar || 'images/default.WEBP'}"
                style="width:60px;height:60px;border-radius:50%;object-fit:cover;border:2px solid #555;">

            <div>
                <b>${currentUser.username}</b><br>
                Role: ${currentUser.role}
            </div>

        </div>
    `;

    // 🔥 STAFF VISIBILITY
    if (!hasPermission(currentUser, "canViewUsers")) {
        let staff = document.querySelector(".staffOnly");
        if (staff) staff.style.display = "none";
    }

    // 🟢 ONLINE SYSTEM
    let online = [];

    online.push("🟢 " + currentUser.username);

    let onlineList = document.getElementById("onlineList");
    if (onlineList) onlineList.innerHTML = online.join("<br>");

    let statusText = document.getElementById("statusText");
    if (statusText) statusText.innerHTML = `Online / ${online.length} players`;

    // 🔄 RENDERS
    renderUsers();
    renderTickets();

    // 🔥 DEBUG 
    console.log("LOGIN USER:", currentUser);
    console.log("ROLE:", currentUser.role);
    console.log("CAN ACCEPT:", hasPermission(currentUser, "canAcceptTickets"));
}

/* STAFF CHECK */
function isStaff(){
    return ["Vlasnik","Podvlasnik","Developer","Admin"]
    .includes(currentUser.role);
}

/* USERS PANEL */
function renderUsers() {

    let list = document.getElementById("userList");
    if (!list) return;

    list.innerHTML = "";

    let users = getUsers();

    // 🔐 samo NeLe i Vlasnik mogu edit role
    let canEditRole =
        currentUser &&
        (
            currentUser.username === "NeLe" ||
            ["Vlasnik", "Admin", "Developer"].includes(currentUser.role)
        );

    users.forEach(u => {

        let div = document.createElement("div");
        div.className = "userItemGrid userCard";

        let avatar = u.avatar || null;
        let letter = (u.username || "?").charAt(0).toUpperCase();

        div.innerHTML = `
            <div class="avatar">
                ${u.avatar
                    ? `<img src="${u.avatar}" style="width:100%;height:100%;border-radius:50%;object-fit:cover;">`
                    : u.username.charAt(0).toUpperCase()
                }
            </div>

            <div class="name">${u.username}</div>
            <div class="role">${u.role || "Member"}</div>

            ${canEditRole ? `
                <button class="roleBtn" data-user="${u.username}">
                    ➕
                </button>
            ` : ""}
        `;

        // 👤 klik na karticu = profil (SVI mogu)
        div.addEventListener("click", () => {
            openUserProfile(u.username);
        });

        // ➕ role button (SAMO admini)
        if (canEditRole) {
            let btn = div.querySelector(".roleBtn");

            btn.addEventListener("click", (e) => {
                e.stopPropagation(); // da ne otvara profil

                openRoleMenu(e, u.username);
            });
        }

        list.appendChild(div);
    });
}

let currentTicketType = "";

function openTicketType(type){

    currentTicketType = type;

    let title = "Ticket";

    if(type === "player")
        title = "🚨 Prijava igrača";

    if(type === "bug")
        title = "🐞 Prijava buga";

    if(type === "unban")
        title = "🔓 Zahtev za unban";

    if(type === "account")
        title = "👤 Pomoć oko naloga";

    document.getElementById("ticketTitle").innerText = title;

    openWindow("ticketCreate");
}

function createTicket() {

    if (ticketLock) return;
    ticketLock = true;

    try {

        // 🔐 LOGIN CHECK
        if (!currentUser) {
            showToast("Not logged in!", "error");
            return;
        }

        // 🔥 ELEMENT CHECK
        const subjectEl = document.getElementById("ticketSubject");
        const messageEl = document.getElementById("ticketMessage");

        if (!subjectEl || !messageEl) {
            showToast("Ticket form missing!", "error");
            return;
        }

        const subject = subjectEl.value.trim();
        const message = messageEl.value.trim();

        if (!subject || !message) {
            showToast("Fill all fields!", "error");
            return;
        }

        // ⏳ COOLDOWN CHECK
        if (!canSendTicket()) {
            let last = localStorage.getItem("reb_lastTicketTime_" + currentUser.username);
            let remaining = TICKET_COOLDOWN - (Date.now() - parseInt(last || 0));
            let seconds = Math.ceil(remaining / 1000);

            showToast("Wait " + seconds + "s", "error");
            return;
        }

        // 💾 LOAD TICKETS
        let tickets = JSON.parse(localStorage.getItem("reb_tickets")) || [];

        // 🎫 CREATE TICKET
        const newTicket = {
            id: Date.now(),
            author: currentUser.username,
            type: currentTicketType || "general",
            subject: subject,
            message: message,
            status: "Pending",
            date: new Date().toLocaleString(),
            replies: []
        };

        tickets.push(newTicket);

        localStorage.setItem("reb_tickets", JSON.stringify(tickets));

        // 🔊 SOUND (BITNO)
        playTicketSound();

        // 🔥 COOLDOWN SET
        setTicketCooldown();

        // 🧹 CLEAR INPUTS
        subjectEl.value = "";
        messageEl.value = "";

        // 🔄 UI UPDATE
        renderTickets();
        updateTicketButton();

        // 📢 SUCCESS
        showToast("Ticket successfully sent!", "success");

        openWindow("tickets");

        // 💬 DISCORD WEBHOOK
        fetch("https://discord.com/api/webhooks/1513561316894179390/Zp1h7HLKxvJMZbQq-Ph6mFNt8y0qe-iwM0tRnW8wWsc7Y1e78sL1ah4_u4yjfu9a3kk7", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                content:
`🎫 NEW TICKET
===================
👤 Author: ${currentUser.username}
📂 Type: ${currentTicketType || "general"}
📌 Subject: ${subject}
===================
📝 Message:
${message}`
            })
        }).catch(err => console.log("Discord error:", err));

    } catch (err) {
        console.error("createTicket error:", err);
        showToast("Something went wrong!", "error");

    } finally {
        ticketLock = false;
    }
}

function renderTickets() {

    const list = document.getElementById("ticketList");
    if (!list) return;

    let tickets = [];

    try {
        tickets = JSON.parse(localStorage.getItem("reb_tickets") || "[]");
    } catch (e) {
        console.error("Ticket parse error:", e);
        tickets = [];
    }

    list.innerHTML = "";

    tickets.forEach(t => {

        let div = document.createElement("div");
        div.className = "card";

        div.innerHTML = `
            <b>${t.subject ?? "No subject"}</b><br>
            👤 ${t.author ?? "Unknown"}<br>
            📂 Type: ${t.type ?? "general"}<br>
            📝 ${t.message ?? ""}<br>
            📌 Status: <b>${getStatusBadge(t.status)}</b>
        `;

        let actions = document.createElement("div");
        actions.style.marginTop = "10px";
        actions.style.display = "flex";
        actions.style.gap = "8px";
        actions.style.flexWrap = "wrap";

        // 🔥 SAFE USER
        let user = currentUser || {};
        let username = user.username || "";

        // 👑 FORCE FULL PERMS FOR NeLe
        let isOwner = user.username === "NeLe";

        let canAccept = isOwner || (typeof hasPermission === "function" && hasPermission(user, "canAcceptTickets"));
        let canReject = isOwner || (typeof hasPermission === "function" && hasPermission(user, "canRejectTickets"));
        let canDelete = isOwner || (typeof hasPermission === "function" && hasPermission(user, "canDeleteTickets"));

        // ✔ ACCEPT
        if (canAccept) {
            let accept = document.createElement("button");
            accept.innerText = "Accept";
            accept.onclick = () => updateTicketStatus(t.id, "Accepted");
            actions.appendChild(accept);
        }

        // ✔ REJECT
        if (canReject) {
            let reject = document.createElement("button");
            reject.innerText = "Reject";
            reject.onclick = () => updateTicketStatus(t.id, "Rejected");
            actions.appendChild(reject);
        }

        // ✔ DELETE
        if (canDelete) {
            let del = document.createElement("button");
            del.innerText = "Delete";
            del.onclick = () => deleteTicket(t.id);
            actions.appendChild(del);
        }
        let replyBtn = document.createElement("button");

        replyBtn.innerHTML = `💬 ${t.replies?.length || 0}`;
        replyBtn.style.marginLeft = "auto";
        replyBtn.style.fontSize = "12px";
        replyBtn.style.padding = "4px 8px";

        replyBtn.onclick = () => openTicketReplies(t.id);

        actions.appendChild(replyBtn);



        // 🔥 only add actions if exists
        if (actions.children.length > 0) {
            div.appendChild(actions);
        }

        list.appendChild(div);
    });
}

function updateTicketStatus(id, status){
    let tickets = JSON.parse(localStorage.getItem("reb_tickets")) || [];

    let t = tickets.find(x => x.id === id);
    if(t){
        t.status = status;
    }

    localStorage.setItem("reb_tickets", JSON.stringify(tickets));
    renderTickets();
}

function deleteTicket(id){
    let tickets = JSON.parse(localStorage.getItem("reb_tickets")) || [];

    tickets = tickets.filter(t => t.id !== id);

    localStorage.setItem("reb_tickets", JSON.stringify(tickets));
    renderTickets();
}

function getStatusBadge(status) {

    let s = (status || "Pending").toLowerCase();

    if (s === "pending") {
        return `<span class="status pending">⏳ Pending</span>`;
    }

    if (s === "accepted") {
        return `<span class="status accepted">✅ Accepted</span>`;
    }

    if (s === "rejected") {
        return `<span class="status rejected">❌ Rejected</span>`;
    }

    return `<span class="status unknown">❔ Unknown</span>`;
}

function playTicketSound(){
    const sound = document.getElementById("ticketSound");
    if(!sound) return;

    sound.currentTime = 0;
    sound.play().catch(err => console.log("Sound blocked:", err));
}

document.addEventListener("click", () => {
    const sound = document.getElementById("ticketSound");
    if(sound) {
        sound.play().then(() => {
            sound.pause();
            sound.currentTime = 0;
        }).catch(() => {});
    }
}, { once: true });

function openUserProfile(username){

    let users = getUsers();
    let user = users.find(u => u.username === username);

    if(!user){
        showToast("User not found!", "error");
        return;
    }

    let tickets = JSON.parse(localStorage.getItem("reb_tickets") || "[]");
    let userTickets = tickets.filter(t => t.author === username);

    let profile = document.getElementById("profileCard");

    if(!profile){
        console.error("profileCard missing in HTML!");
        return;
    }

    profile.innerHTML = `
        <div style="width:80px;height:80px;border-radius:50%;
            background:#333;display:flex;align-items:center;
            justify-content:center;overflow:hidden;margin-bottom:10px;">

            ${user.avatar
                ? `<img src="${user.avatar}" style="width:100%;height:100%;object-fit:cover;">`
                : username.charAt(0).toUpperCase()
            }

        </div>

        <h3>${user.username}</h3>

        <div class="roleBadge">${user.role || "Member"}</div>

        <br>

        📅 Joined: ${user.joined || "Unknown"}<br>
        ⚠ Warnings: ${user.warnings || 0}<br>
        🎫 Tickets: ${userTickets.length}<br>
    `;

    openWindow("userProfile");
}

function addWarning(username){

    let users = getUsers();
    let user = users.find(u => u.username === username);

    if(!user) return;

    user.warnings = (user.warnings || 0) + 1;

    saveUsers(users);

    showToast(username + " warned!", "error");

    renderUsers();
}

function openRoleMenu(e, username){
    e.stopPropagation();

    if (!(currentUser.username === "NeLe" || currentUser.role === "Vlasnik")) {
        showToast("Nemate dozvolu!", "error");
        return;
    }

    let role = prompt(
        "Izaberi rolu:\nVlasnik\nAdmin\nDeveloper\nMember"
    );

    if(!role) return;

    let users = getUsers();
    let target = users.find(u => u.username === username);

    if(!target) return;

    target.role = role;
    saveUsers(users);

    if(currentUser.username === username){
        currentUser.role = role;
        localStorage.setItem("reb_user", JSON.stringify(currentUser));
    }

    renderUsers();
    renderAccountUI();
}

function renderAccount(){

    if(!currentUser) return;

    let users = getUsers();
    let user = users.find(u => u.username === currentUser.username);

    if(user){
        currentUser = user;
        localStorage.setItem("reb_user", JSON.stringify(currentUser));
    }

    const accInfo = document.getElementById("accInfo");

    accInfo.innerHTML = `
        <div style="display:flex;align-items:center;gap:15px;">

            <div style="width:60px;height:60px;border-radius:50%;
                background:#333;overflow:hidden;display:flex;
                align-items:center;justify-content:center;">

                ${currentUser.avatar
                    ? `<img src="${currentUser.avatar}"
                        style="width:100%;height:100%;object-fit:cover;">`
                    : currentUser.username.charAt(0).toUpperCase()
                }

            </div>

            <div>
                <b>${currentUser.username}</b><br>
                Role: ${currentUser.role}
            </div>

        </div>
    `;
}

function openSettings(){
    const input = document.getElementById("avatarFile");

    // 🔥 reset svaki put kad otvaraš
    input.value = "";

    input.click();
}

function closeSettings(){
    document.getElementById("settingsModal").classList.add("hidden");
}

const avatarInput = document.getElementById("avatarFile");

if (avatarInput) {
    avatarInput.addEventListener("change", function () {
        let file = this.files[0];
        if (!file) return;

        let reader = new FileReader();

        reader.onload = function (e) {
            let url = e.target.result;

            // 🔴 PROVERA VELIČINE (base64)
            if (url.length > 800000) {
                showToast(
                    "Upload neuspešan!\n\n" +
                    "✔ Dozvoljeni formati: PNG, JPG, JPEG, WEBP\n" +
                    "✔ Preporučene dimenzije: 256x256 px (128x128 – 512x512)\n" +
                    "✔ Maksimalna veličina: 200KB\n\n" +
                    "Smanji sliku i pokušaj ponovo.",
                    "error"
                );
                return;
            }

            let users = getUsers();
            let user = users.find(u => u.username === currentUser.username);

            if (!user) return;

            user.avatar = url;
            currentUser.avatar = url;

            saveUsers(users);

            // 🔴 TRY/CATCH ZA LOCALSTORAGE
            try {
                localStorage.setItem("reb_user", JSON.stringify(currentUser));
            } catch (e) {
                if (e.name === "QuotaExceededError") {
                    showToast(
                        "Storage pun! Smanji sliku na 256x256 px i <200KB.",
                        "error"
                    );
                } else {
                    console.error(e);
                }
                return;
            }

            renderUsers();
            start();

            showToast("Avatar updated!", "success");

            avatarInput.value = "";
        };

        reader.readAsDataURL(file);
    });
}

function syncCurrentUser(){
    let users = getUsers();
    let fresh = users.find(u => u.username === currentUser.username);
    if (fresh) currentUser = fresh;
}

function renderAccountUI() {

    let users = getUsers();
    let freshUser = users.find(u => u.username === currentUser.username);

    if (!freshUser) return;

    currentUser = freshUser;

    accInfo.innerHTML = `
        <div style="display:flex; align-items:center; gap:15px;">

            <img src="${currentUser.avatar || 'images/default.WEBP'}"
                style="width:60px;height:60px;border-radius:50%;object-fit:cover;border:2px solid #555;">

            <div>
                <b>${currentUser.username}</b><br>
                Role: ${currentUser.role}
            </div>

        </div>
    `;
}

let selectedUserRoleTarget = null;

function openRoleMenu(e, username){
    e.stopPropagation();

    if (!(currentUser.username === "NeLe" || currentUser.role === "Vlasnik")) {
        showToast("Nemate dozvolu!", "error");
        return;
    }

    selectedUserRoleTarget = username;

    document.getElementById("roleModal").classList.remove("hidden");
    document.getElementById("roleModal").classList.add("show");
}

function closeRoleModal(){
    document.getElementById("roleModal").classList.add("hidden");
    document.getElementById("roleModal").classList.remove("show");
    selectedUserRoleTarget = null;
}

function selectRole(role){

    if(!selectedUserRoleTarget) return;

    let users = getUsers();
    let target = users.find(u => u.username === selectedUserRoleTarget);

    if(!target) return;

    // 👑 Samo Vlasnik ili NeLe mogu menjati Vlasnika
    if (
        target.role === "Vlasnik" &&
        currentUser.role !== "Vlasnik" &&
        currentUser.username !== "NeLe"
    ) {
        showToast("Ne možete menjati Vlasnika!", "error");
        return;
    }

    // 👑 Samo Vlasnik ili NeLe mogu dodeliti Vlasnik rolu
    if (
        role === "Vlasnik" &&
        currentUser.role !== "Vlasnik" &&
        currentUser.username !== "NeLe"
    ) {
        showToast("Samo Vlasnik može dodeliti Vlasnik rolu!", "error");
        return;
    }

    target.role = role;

    saveUsers(users);

    if(currentUser.username === target.username){
        currentUser.role = role;
        localStorage.setItem("reb_user", JSON.stringify(currentUser));
    }

    renderUsers();
    renderAccountUI();

    showToast("Role updated: " + role, "success");

    closeRoleModal();
}














//////////----------------------------------------------

let rulesText = `

🛡️ REBCraft Server Pravila

Dobrodošli na REBCraft!
Da bi svi igrači imali fer, stabilno i prijatno iskustvo, obavezno je poštovati sledeća pravila.


1. 👥 Opšte ponašanje
---------------------------------------------------------------
Zabranjeno je vrijeđanje igrača, staffa ili servera.
Zabranjen je spam u chat-u (ponavljanje poruka, caps lock spam).
Zabranjeno je provociranje, toksično ponašanje i trolling.
Poštuj sve igrače bez obzira na rank.


2. 🚫 Čitovanje i exploiti
---------------------------------------------------------------
Bilo kakav hack/cheat klijent je strogo zabranjen.
Zabranjen je X-Ray, Fly hack, KillAura i slični modovi.
Iskorištavanje bugova (exploit) će rezultirati kaznom.
Ako pronađeš bug, dužan si prijaviti staff timu.


3. 🏗️ Grief i gradnja
---------------------------------------------------------------
Zabranjeno je uništavanje tuđih kuća i imovine.
Zabranjen je grief spawn-a i javnih zona.
Ne smiješ krasti iz sanduka drugih igrača.
Poštuj privatnu imovinu (claim sistem ako postoji).


4. 💬 Chat pravila
---------------------------------------------------------------
Zabranjen je spam, flood i reklame drugih servera.
Zabranjeno je psovanje u velikoj mjeri i vrijeđanje.
English / BHS je dozvoljen, ali bez preterivanja.
Staff odluke u chatu su konačne.


5. 👑 Staff pravila
---------------------------------------------------------------
Staff ima pravo da kazni igrače koji krše pravila.
Raspravljanje sa staffom u toku kazne je zabranjeno.
Ako smatraš da je staff pogriješio, koristi forum ili report sistem.
Lažno prijavljivanje igrača će biti kažnjeno.


6. 🔐 Account sigurnost
---------------------------------------------------------------
Svaki igrač je odgovoran za svoj nalog.
Dijeljenje passworda nije dozvoljeno.
Ako izgubite nalog, kontaktirajte staff.
Preporučuje se jaka lozinka.


7. ⚖️ Kazne
---------------------------------------------------------------
Kršenje pravila može rezultirati:

⚠ Warning (opomena)
🔇 Mute 
⛔ Kick 
🔨 Ban 

Staff odlučuje o kazni prema težini prekršaja.

8. 📌 Završna napomena

Ulaskom na server REBCraft, automatski prihvataš ova pravila.
Neznanje pravila nije izgovor.
`;



//////////----------------------------------------------





let joinGuideText = `
🟢 Kako ući na REBCraft server?

Dobrodošli na REBCraft!
Ako si novi igrač i želiš da se pridružiš našem serveru, prati ove jednostavne korake:

1. 🎮 Pokretanje Minecraft-a

Prvo pokreni Minecraft Java Edition (preporučena verzija je ona koju server koristi – 26.1.2).

Ako nemaš Minecraft:

Instaliraj originalni launcher ili TLauncher (ako server to dozvoljava)
Sačekaj da se igra učita
2. 🌐 Dodavanje servera

Idi na:

Multiplayer → Add Server

U polje unesi:

IP: ( koi se nalazi na Server strani )

Klikni Done.

3. 🚀 Ulazak na server
Klikni na server iz liste
Pritisni Join Server
Sačekaj da se učita konekcija

Ako je server pun, sačekaj nekoliko minuta i pokušaj ponovo.

4. 🔐 Registracija / Login

Kada prvi put uđeš na server:

Ako si nov → registruj se:
/register lozinka lozinka
Ako si već registrovan:
/login lozinka

⚠️ Važno:

Nemoj dijeliti svoj password nikome
Staff nikada ne traži lozinku
5. 📌 Pravila prije igranja

Pre nego što počneš igrati, OBAVEZNO pročitaj pravila servera.

Kršenje pravila može rezultirati:

Warning
Mute
Kick
Ban
6. 💡 Savjeti za početak
Prvo se zaštiti i napravi bazu
Ne vjeruj nepoznatim igračima odmah
Koristi /spawn da se vratiš na početak
Pridruži se community-u na forumu
🎯 Završno

Sada si spreman da igraš na REBCraft serveru!

Vidimo se u igri 🔥
`;

//////////----------------------------------------------

//* DISCORD */
function openDiscord(){
    window.open("https://discord.gg/z8ZQHVPh", "_blank");
}

/* WINDOWS */
function openWindow(id){
    document.querySelectorAll(".window").forEach(w=>w.classList.remove("active"));

    let el = document.getElementById(id);
    if(el) el.classList.add("active");

    // 🔥 AUTO REFRESH TICKETS KAD OTVORIŠ TAB
    if(id === "tickets"){
        renderTickets();
    }
}

/* TOPIC */
function openTopic(t,c){
    title.innerText = t;
    content.innerText = c;
    openWindow("topic");
}

/* LOGOUT */
function logout(){
    localStorage.removeItem("reb_user");
    location.reload();
}

/* AUTH SWITCH */
function showLogin(){
    hideAllAuthScreens();
    loginBox.classList.remove("hidden");
}

function showRegister(){
    hideAllAuthScreens();
    registerBox.classList.remove("hidden");
}

function showForgot(){
    hideAllAuthScreens();
    forgotScreen.classList.remove("hidden");
}

function hideAllAuthScreens(){
    loginBox.classList.add("hidden");
    registerBox.classList.add("hidden");
    forgotScreen.classList.add("hidden");
}

/* INIT */
window.onload = function(){

    let u = localStorage.getItem("reb_user");

    if(u){
        currentUser = JSON.parse(u);

        let users = getUsers();
        let fullUser = users.find(x => x.username === currentUser.username);

        if(fullUser && fullUser.role){
            currentUser.role = fullUser.role;
        }

        if(!currentUser.role){
            currentUser.role = "Member";
        }

        start();
    }
}

/* 🔥 LOGO ANIMATION */
function playLogoAnimation() {
    const logo = document.getElementById("bgLogo");
    if (!logo) return;

    logo.classList.remove("spin");
    void logo.offsetWidth;
    logo.classList.add("spin");
}

/* 💰 OPEN PAYMENT MODAL */
function openPayment(event, pack) {
    event.preventDefault();

    const modal = document.getElementById("paymentModal");

    // pokaži modal
    modal.classList.remove("hidden");
    modal.classList.add("show");
    let paypal = "";
    let stripe = "";

    switch (pack) {
        case "bronze":
            paypal = "https://paypal.me/";
            stripe = "https://buy.stripe.com/";
            break;

        case "silver":
            paypal = "https://paypal.me/";
            stripe = "https://buy.stripe.com/";
            break;

        case "gold":
            paypal = "https://paypal.me/";
            stripe = "https://buy.stripe.com/";
            break;
    }

    document.getElementById("paypalLink").href = paypal;
    document.getElementById("stripeLink").href = stripe;
}

function closeModal() {
    const modal = document.getElementById("paymentModal");

    modal.classList.remove("show");
    modal.classList.add("hidden");
}

function showToast(message, type = "success"){
    const toast = document.getElementById("toast");

    toast.innerText = message;
    toast.className = "toast show " + type;

    setTimeout(() => {
        toast.classList.remove("show");
    }, 5000);
}

function resetPassword(){

    let u = document.getElementById("forgotUser").value.trim();
    let p1 = document.getElementById("newPass").value.trim();
    let p2 = document.getElementById("confirmPass").value.trim();

    if(!u || !p1 || !p2){
        showToast("Fill all fields!", "error");
        return;
    }

    if(p1 !== p2){
        showToast("Passwords do not match!", "error");
        return;
    }

    let users = getUsers();

    let user = users.find(x =>
        x.username.toLowerCase() === u.toLowerCase()
    );

    if(!user){
        showToast("User not found!", "error");
        return;
    }

    user.password = p1;
    saveUsers(users);

    showToast("Password changed successfully!", "success");

    showLogin();
}

function canSendTicket(){

    let last = localStorage.getItem("reb_lastTicketTime_" + currentUser.username);

    if(!last) return true;

    let lastTime = parseInt(last);

    if(isNaN(lastTime)) return true;

    let diff = Date.now() - lastTime;

    return diff >= TICKET_COOLDOWN;
}

function setTicketCooldown(){
    localStorage.setItem(
        "reb_lastTicketTime_" + currentUser.username,
        Date.now()
    );
}

function updateTicketButton(){
    let btn = document.getElementById("ticketBtn");
    if(!btn) return;

    if(!currentUser) return;

    let last = localStorage.getItem("reb_lastTicketTime_" + currentUser.username);

    if(!last){
        btn.style.display = "inline-block";
        btn.disabled = false;
        return;
    }

    let lastTime = parseInt(last);
    if(isNaN(lastTime)){
        btn.style.display = "inline-block";
        btn.disabled = false;
        return;
    }

    let remaining = TICKET_COOLDOWN - (Date.now() - lastTime);

    if(remaining > 0){
        // 🔥 HIDE BUTTON DURING COOLDOWN
        btn.style.display = "none";
    } else {
        // 🔥 SHOW AGAIN AFTER COOLDOWN
        btn.style.display = "inline-block";
        btn.disabled = false;
    }
}

function copyServerIP(){
    navigator.clipboard.writeText("185.195.237.241:25006");
    showToast("Server IP successfully copied!", "success");
}

window.addEventListener("load", () => {
    const sound = document.getElementById("ticketSound");
    if(!sound) return;

    sound.volume = 0.8;
});

let currentReplyTicket = null;

function getUserRole(username) {
    let users = getUsers();
    let user = users.find(u => u.username === username);
    return user?.role || "Member";
}

function openTicketReplies(ticketId){

    currentReplyTicket = ticketId;

    let tickets = JSON.parse(localStorage.getItem("reb_tickets") || "[]");
    let ticket = tickets.find(t => t.id === ticketId);

    let list = document.getElementById("replyList");
    list.innerHTML = "";

    (ticket.replies || []).forEach(r => {

        let div = document.createElement("div");
        div.className = "card";

        let role = getUserRole(r.author);

        let crown = "";
        let color = "#d6ffd6"; // default

        if (role === "Vlasnik") {
            crown = " 👑";
            color = "gold";
        }

        if (role === "Admin") {
            crown = " 🛡";
            color = "#ff4d4d";
        }

        div.innerHTML = `
            <b style="color:${color}">
                ${r.author}${crown}
            </b><br>
            ${r.message}<br>
            <small>${r.date}</small>
        `;

        list.appendChild(div);
    });

    // permission check
    const canReply =
        currentUser.username === "NeLe" ||
        hasPermission(currentUser, "canReplyTickets");

    const textarea = document.getElementById("replyMessage");
    const btn = document.getElementById("sendReplyBtn");

    if (canReply) {
        textarea.style.display = "block";
        btn.style.display = "inline-block";
    } else {
        textarea.style.display = "none";
        btn.style.display = "none";
    }

    openWindow("ticketReplies");
}

function sendReply(){

    const isOwner = currentUser?.username === "NeLe";

    const canReply =
        isOwner ||
        (typeof hasPermission === "function" &&
        hasPermission(currentUser, "canReplyTickets"));

    if (!canReply) {
        showToast("Nemate dozvolu za reply!", "error");
        return;
    }

    let msg = document.getElementById("replyMessage").value.trim();
    if(!msg) return;

    let tickets = JSON.parse(localStorage.getItem("reb_tickets") || "[]");

    let ticket = tickets.find(t => t.id === currentReplyTicket);
    if(!ticket) return;

    if(!ticket.replies) ticket.replies = [];

    ticket.replies.push({
        author: currentUser.username,
        message: msg,
        date: new Date().toLocaleString()
    });

    localStorage.setItem("reb_tickets", JSON.stringify(tickets));

    document.getElementById("replyMessage").value = "";

    openTicketReplies(currentReplyTicket);
    renderTickets();
}

function getUserRole(username) {
    let users = getUsers();
    let user = users.find(u => u.username === username);
    return user?.role || "Member";
}