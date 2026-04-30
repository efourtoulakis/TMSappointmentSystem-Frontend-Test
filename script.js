

/* ==========================================================
   API CONFIG
========================================================== */
let currentGuid = null;
let currentAppointmentData = null;
let currentStorageCost = 0;

const API_BASE_URL = "https://user.goldair.gr/TMSAppointmentSystemAPI/api/Appointment";
const params = new URLSearchParams(window.location.search);
const guid = params.get("guid");
const API_KEY = "Goldair_Secret(MyStr0ngP@ssW0rd_{2oZ6})";


/* ==========================================================
   HELPERS
========================================================== */
function formatDateForInput(dateValue) {
    const d = new Date(dateValue);
    if (isNaN(d.getTime())) return "";
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatDateForDisplay(dateValue) {
    const d = new Date(dateValue);
    if (isNaN(d.getTime())) return "-";
    return d.toLocaleDateString("el-GR");
}

function formatCurrencyEUR(value) {
    if (value === null || value === undefined || value === "") return "-";
    const num = Number(value);
    if (Number.isNaN(num)) return "-";
    return `${num.toFixed(2).replace(".", ",")} €`;
}

function formatNumber(value, decimals = 2) {
    if (value === null || value === undefined || value === "") return "-";
    const num = Number(value);
    if (Number.isNaN(num)) return "-";
    return num.toFixed(decimals).replace(".", ",");
}

function addDays(dateValue, days) {
    const d = new Date(dateValue);
    if (isNaN(d.getTime())) return null;
    d.setDate(d.getDate() + days);
    return d;
}

function clearNewAddressFields() {
    const ids = ["new_name", "new_street", "new_zip", "new_city", "new_region", "phone", "new_code"];

    ids.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.value = "";
            el.style.borderColor = "#444";
        }
    });




}

function updateStorageCostMessage(amount) {
    const messageBox = document.getElementById("storageCostMessage");
    if (!messageBox) return;

    const numericAmount = Number(amount);

if (Number.isNaN(numericAmount) || numericAmount <= 0) {
    messageBox.textContent = "";
    messageBox.classList.add("hidden");
    return;
}

const formattedAmount = numericAmount.toFixed(2).replace(".", ",");

messageBox.innerHTML = `
<div class="storage-text">
    Βάσει της δηλωθείσας ημερομηνίας παράδοσης το κόστος προσωρινής αποθήκευσης ανέρχεται:
</div>

<div class="storage-amount-box">
    ${formattedAmount}&nbsp;€
</div>
`;

messageBox.classList.remove("hidden");
}


function recalculateStorageCost() {
    if (!currentAppointmentData) {
        updateStorageCostMessage(0);
        currentStorageCost = 0;
        return;
    }

    if (!deliveryDate.value) {
        updateStorageCostMessage(0);
        currentStorageCost = 0;
        return;
    }

    const result = calculateStorageCost(
        currentAppointmentData.arrivalDate,
        deliveryDate.value,
        currentAppointmentData.weightKG,
        currentAppointmentData.volumeM3,
        currentAppointmentData.priceList
    );

    currentStorageCost = result?.totalCost || 0;
    updateStorageCostMessage(currentStorageCost);

    console.log("STORAGE COST RESULT:", result);
}




/* ==========================================================
   ΥΠΟΛΟΓΙΣΜΟΣ ΚΟΣΤΟΣ ΠΡΟΣΩΡΙΝΗΣ ΑΠΟΘΗΚΕΥΣΗΣ
========================================================== */

function calculateStorageCost(arrivalDate, requestedDeliveryDate, weightKG, volumeM3, priceList) {
    if (!arrivalDate || !requestedDeliveryDate || !priceList) {
        return null;
    }

    const arrival = new Date(arrivalDate);
    const delivery = new Date(requestedDeliveryDate);

    // Κρατάμε μόνο ημερομηνία (όχι ώρες), γιατί μιλάμε για ημερολογιακές ημέρες
    arrival.setHours(0, 0, 0, 0);
    delivery.setHours(0, 0, 0, 0);

    const msPerDay = 1000 * 60 * 60 * 24;
    const diffDays = Math.floor((delivery - arrival) / msPerDay) + 1; // arrival = day 1

    if (diffDays <= 5) {
        return {
            totalCost: 0,
            chargeableDays: 0,
            storageDayNumber: diffDays,
            chargeableWeight: Math.max(Number(weightKG) || 0, (Number(volumeM3) || 0) * 333),
            weightUnits: Math.max(Number(weightKG) || 0, (Number(volumeM3) || 0) * 333) / 100,
            breakdown: {
                days6_10: 0,
                days11_20: 0,
                days21_30: 0,
                days31plus: 0
            }
        };
    }

    const volumetricWeight = (Number(volumeM3) || 0) * 333;
    const actualWeight = Number(weightKG) || 0;
    const chargeableWeight = Math.max(actualWeight, volumetricWeight);
    const weightUnits = chargeableWeight / 100;

    // Πόσες ημέρες πέφτουν σε κάθε κλίμακα
    const days6_10 = Math.max(0, Math.min(diffDays, 10) - 5);
    const days11_20 = Math.max(0, Math.min(diffDays, 20) - 10);
    const days21_30 = Math.max(0, Math.min(diffDays, 30) - 20);
    const days31plus = Math.max(0, diffDays - 30);

    const totalCost =
        (days6_10 * (priceList.cost6_10 || 0) +
         days11_20 * (priceList.cost11_20 || 0) +
         days21_30 * (priceList.cost21_30 || 0) +
         days31plus * (priceList.cost31plus || 0)) * weightUnits;

    return {
        totalCost,
        chargeableDays: days6_10 + days11_20 + days21_30 + days31plus,
        storageDayNumber: diffDays,
        chargeableWeight,
        weightUnits,
        breakdown: {
            days6_10,
            days11_20,
            days21_30,
            days31plus
        }
    };
}


/* ==========================================================
   ORTHODOX EASTER & GREEK HOLIDAYS
========================================================== */
function getOrthodoxEaster(year) {
    const a = year % 4;
    const b = year % 7;
    const c = year % 19;
    const d = (19 * c + 15) % 30;
    const e = (2 * a + 4 * b - d + 34) % 7;
    const month = Math.floor((d + e + 114) / 31);
    const day = ((d + e + 114) % 31) + 1;
    return new Date(year, month - 1, day + 13);
}

function getGreekHolidays(year) {
    const easter = getOrthodoxEaster(year);
    const easterMonday = new Date(easter);
    easterMonday.setDate(easter.getDate() + 1);

    return [
        new Date(year, 0, 1),
        new Date(year, 0, 6),
        new Date(year, 2, 25),
        easterMonday,
        new Date(year, 4, 1),
        new Date(year, 7, 15),
        new Date(year, 9, 28),
        new Date(year, 11, 25),
        new Date(year, 11, 26)
    ];
}

function isInvalidDate(date) {
    const today = new Date();

    today.setHours(0, 0, 0, 0);
    date.setHours(0, 0, 0, 0);

    if (date.getTime() === today.getTime()) return true;

    const day = date.getDay();
    if (day === 0 || day === 6) return true;

    const holidays = getGreekHolidays(date.getFullYear());
    return holidays.some(h =>
        h.getDate() === date.getDate() && h.getMonth() === date.getMonth()
    );
}


/* ==========================================================
   MODAL POPUP
========================================================== */
const modal = document.getElementById("modalOverlay");
const modalMessage = document.getElementById("modalMessage");
const modalClose = document.getElementById("modalClose");

function showPopup(msg) {
    modalMessage.textContent = msg;
    modal.classList.remove("hidden");
}

modalClose.addEventListener("click", () => {
    modal.classList.add("hidden");
});


/* ==========================================================
   DATE PICKER
========================================================== */
const dateBar = document.getElementById("dateClickArea");
const deliveryDate = document.getElementById("deliveryDate");
const deliveryDateDisplay = document.getElementById("deliveryDateDisplay");

function openDatePicker() {
    if (!deliveryDate) return;

    if (typeof deliveryDate.showPicker === "function") {
        deliveryDate.showPicker();
    } else {
        deliveryDate.focus();
        deliveryDate.click();
    }
}

dateBar.addEventListener("click", () => {
    openDatePicker();
});

deliveryDate.addEventListener("change", () => {
    const d = new Date(deliveryDate.value);

    if (isInvalidDate(d)) {
        deliveryDate.value = "";
        deliveryDateDisplay.value = "";
        updateStorageCostMessage(0);
        currentStorageCost = 0;
        showPopup("Η ημερομηνία επιλογής δεν μπορεί να είναι αυθημερόν, Σάββατο, Κυριακή ή αργία.");
        return;
    }
   
    deliveryDateDisplay.value = formatDateForDisplay(deliveryDate.value);
    recalculateStorageCost();
});

deliveryDateDisplay.addEventListener("click", () => {
    openDatePicker();
});



/* ==========================================================
   NEW ADDRESS — SHOW / HIDE
========================================================== */
const changeAddressBtn = document.getElementById("changeAddressBtn");
const cancelNewAddress = document.getElementById("cancelNewAddress");
const newAddressSection = document.getElementById("newAddressSection");


changeAddressBtn.addEventListener("click", () => {
    const selectedRadio = document.querySelector("input[name='deliveryMethod']:checked");

    if (!selectedRadio || selectedRadio.value !== "address") {
        showPopup("Πρώτα επιλέξτε 'Παράδοση στη δηλωθείσα διεύθυνση'.");
        return;
    }

    clearNewAddressFields();
    newAddressSection.classList.remove("hidden");
});



/* ==========================================================
   CUSTOMER SERVICE CHECKBOX
========================================================== */
const customerService = document.getElementById("customerService");
const customerServicePanel = document.getElementById("customerServicePanel");

customerService.addEventListener("change", () => {
    if (customerService.checked) {
        customerServicePanel.classList.remove("hidden");
    } else {
        customerServicePanel.classList.add("hidden");
    }
});


/* ==========================================================
   PHONE VALIDATION
========================================================== */
const phone = document.getElementById("phone");

if (phone) {
    phone.addEventListener("input", () => {
        phone.value = phone.value.replace(/\D/g, "");
    });
}


/* ==========================================================
   REQUIRED VALIDATION
========================================================== */
function validateNewAddressFields() {
    const fieldMap = [
        { id: "new_name", label: "Επωνυμία / Παραλήπτης" },
        { id: "new_street", label: "Οδός & Αριθμός" },
        { id: "new_zip", label: "Τ.Κ." },
        { id: "new_city", label: "Πόλη" },
        { id: "new_region", label: "Νομός" },
        { id: "phone", label: "Τηλέφωνο επικοινωνίας" },
        { id: "new_code", label: "Κωδικός εγκατάστασης" }
    ];

    for (const f of fieldMap) {
        const el = document.getElementById(f.id);
        if (el && el.value.trim() === "") {
            el.style.borderColor = "#ff4444";
            showPopup(`Συμπληρώστε ${f.label}.`);
            return false;
        } else if (el) {
            el.style.borderColor = "#444";
        }
    }

    const phoneEl = document.getElementById("phone");
    if (phoneEl && phoneEl.value.length !== 10) {
        phoneEl.style.borderColor = "#ff4444";
        showPopup("Το τηλέφωνο πρέπει να έχει υποχρεωτικά 10 ψηφία.");
        return false;
    }

    return true;
}


/* ==========================================================
   DELIVERY METHOD
========================================================== */
const deliveryRadios = document.querySelectorAll("input[name='deliveryMethod']");
const rampMapSection = document.getElementById("rampMapSection");
const defaultAddress = document.getElementById("defaultAddress");

deliveryRadios.forEach(radio => {
    radio.addEventListener("click", () => {
        if (radio.dataset.waschecked === "true") {
            radio.checked = false;
            radio.dataset.waschecked = "false";

            rampMapSection.classList.add("hidden");
            newAddressSection.classList.add("hidden");
            defaultAddress.classList.remove("hidden");
        } else {
            deliveryRadios.forEach(r => r.dataset.waschecked = "false");
            radio.dataset.waschecked = "true";
        }
    });

    radio.addEventListener("change", () => {
        if (radio.value === "ramp" && radio.checked) {
            rampMapSection.classList.remove("hidden");
            newAddressSection.classList.add("hidden");
            defaultAddress.classList.add("hidden");
        }

        if (radio.value === "address" && radio.checked) {
            rampMapSection.classList.add("hidden");
            defaultAddress.classList.remove("hidden");
        }
    });
});


/* ==========================================================
   API FIELD BINDING
========================================================== */

function populateAppointmentUI(data) {
    console.log("populateAppointmentUI raw data:", data);

    // Δουλεύει και αν το API γυρίζει flat JSON και αν γυρίζει nested object
    const appointment = data?.appointment ?? data;

    const status =
        appointment?.appointment_status ||
        appointment?.status ||
        data?.status ||
        "Unknown";

    currentGuid =
        appointment?.appointment_guid ||
        appointment?.appointmentGuid ||
        data?.appointment_guid ||
        null;

    const priceList = data?.priceList ?? {
        cost6_10: appointment?.cost6_10 ?? null,
        cost11_20: appointment?.cost11_20 ?? null,
        cost21_30: appointment?.cost21_30 ?? null,
        cost31plus: appointment?.cost31plus ?? null
    };

    currentAppointmentData = {
        arrivalDate: appointment?.arrival_date || null,
        weightKG: appointment?.weightKG || 0,
        volumeM3: appointment?.volumeM3 || 0,
        priceList: priceList || null
    };

    console.log("STATUS FOUND:", status);
    console.log("CURRENT GUID:", currentGuid);

    // Redirect για όλα τα non-editable states
    if (["Submitted", "Confirmed", "Delivered", "Unknown"].includes(status)) {
    const businessMessage =
        appointment?.message ||
        data?.message ||
        "";

    const businessCode =
        appointment?.statusCode ||
        data?.statusCode ||
        "";

    window.location.href =
        `status.html?status=${encodeURIComponent(status)}` +
        `&message=${encodeURIComponent(businessMessage)}` +
        `&statusCode=${encodeURIComponent(businessCode)}`;

    return;
    }

    if (!appointment || !currentGuid) {
        window.location.href =
            `status.html?status=Unknown&shipment_reference=${encodeURIComponent("-")}`;
        return;
    }

    // Header
    const shipmentReferenceEl = document.getElementById("shipmentReference");
    const arrivalDateEl = document.getElementById("arrivalDate");

    if (shipmentReferenceEl) {
        shipmentReferenceEl.textContent =
        appointment?.shipment_reference ||
        appointment?.shipmentReference ||
        "-";
    }

    if (arrivalDateEl) {
        arrivalDateEl.textContent = formatDateForDisplay(appointment.arrival_date);
    }

    // Banner
    const freeStorageDaysBannerEl = document.getElementById("freeStorageDaysBanner");
    const freeStorageUntilEl = document.getElementById("freeStorageUntil");

    if (freeStorageDaysBannerEl) {
        const freeDaysText = appointment.free_storage_days != null
            ? `${appointment.free_storage_days} ημερολογιακές ημέρες`
            : "-";
        freeStorageDaysBannerEl.textContent = freeDaysText;
    }

    if (freeStorageUntilEl) {
        freeStorageUntilEl.textContent = appointment.second_notify_at
            ? formatDateForDisplay(appointment.second_notify_at)
            : "-";
    }

    // Στοιχεία φορτίου
    const customerNameDisplayEl = document.getElementById("customerNameDisplay");
    const volumeWeightDisplayEl = document.getElementById("volumeWeightDisplay");
    const appointmentStatusDisplayEl = document.getElementById("appointmentStatusDisplay");
    const packagingDescriptionDisplayEl = document.getElementById("packagingDescriptionDisplay");

    if (customerNameDisplayEl) {
        customerNameDisplayEl.textContent = appointment.customer_name || "-";
    }

    if (volumeWeightDisplayEl) {
        const volume = appointment.volumeM3 != null ? `${formatNumber(appointment.volumeM3, 2)} m³` : "-";
        const weight = appointment.weightKG != null ? `${formatNumber(appointment.weightKG, 2)} kg` : "-";
        volumeWeightDisplayEl.textContent = `${volume} / ${weight}`;
    }

    if (appointmentStatusDisplayEl) {
        let statusText = "-";

        switch (appointment.appointment_status) {
            case "Pending":
                statusText = "Ελεύθερο";
                break;
            case "Submitted":
                statusText = "Καταχωρημένο";
                break;
            default:
                statusText = appointment.appointment_status || "-";
        }

        appointmentStatusDisplayEl.textContent = statusText;
    }

    if (packagingDescriptionDisplayEl) {
        packagingDescriptionDisplayEl.textContent = appointment.packaging_description || "-";
    }

    const defaultAddressTextEl = document.getElementById("defaultAddressText");
    if (defaultAddressTextEl) {
        defaultAddressTextEl.innerHTML = `
            <strong>${appointment.customer_name || "-"}</strong><br>
            ${appointment.initial_delivery_address || "-"}<br>
            ${appointment.initial_delivery_zipCode || "-"} ${appointment.initial_delivery_city || "-"}, ${appointment.initial_delivery_area || "-"}<br>
            ΑΦΜ: ${appointment.customer_afm || "-"}
        `;
    }

    if (appointment.requested_delivery_date) {
        deliveryDate.value = formatDateForInput(appointment.requested_delivery_date);
        deliveryDateDisplay.value = formatDateForDisplay(appointment.requested_delivery_date);
    }

    const notesEl = document.getElementById("notes");
    if (notesEl) {
        notesEl.value = appointment.notes || "";
    }

    const customerServiceNotesEl = document.getElementById("customerServiceNotes");
    if (customerServiceNotesEl) {
        customerServiceNotesEl.value = appointment.notes || "";
    }

    customerService.checked = !!appointment.request_customer_service;
    if (appointment.request_customer_service) {
        customerServicePanel.classList.remove("hidden");
    } else {
        customerServicePanel.classList.add("hidden");
    }

    const newCityEl = document.getElementById("new_city");
    const newStreetEl = document.getElementById("new_street");
    const newZipEl = document.getElementById("new_zip");
    const newRegionEl = document.getElementById("new_region");
    const newCodeEl = document.getElementById("new_code");
    const newNameEl = document.getElementById("new_name");

    if (newCityEl) newCityEl.value = "";
    if (newStreetEl) newStreetEl.value = "";
    if (newZipEl) newZipEl.value = "";
    if (newRegionEl) newRegionEl.value = "";
    if (newCodeEl) newCodeEl.value = "";
    if (newNameEl) newNameEl.value = "";

    const rampRadio = document.querySelector("input[value='ramp']");
    const addressRadio = document.querySelector("input[value='address']");

    if (appointment.pickup_type === "RampPickup" && rampRadio) {
        rampRadio.checked = true;
        rampRadio.dataset.waschecked = "true";
        rampMapSection.classList.remove("hidden");
        defaultAddress.classList.add("hidden");
        newAddressSection.classList.add("hidden");
    } else if (appointment.pickup_type === "Delivery" && addressRadio) {
        addressRadio.checked = true;
        addressRadio.dataset.waschecked = "true";
        rampMapSection.classList.add("hidden");
        defaultAddress.classList.remove("hidden");
    }

    const cost6_10El = document.getElementById("cost6_10");
    const cost11_20El = document.getElementById("cost11_20");
    const cost21_30El = document.getElementById("cost21_30");
    const cost31plusEl = document.getElementById("cost31plus");

    if (priceList) {
        if (cost6_10El) cost6_10El.textContent = formatCurrencyEUR(priceList.cost6_10);
        if (cost11_20El) cost11_20El.textContent = formatCurrencyEUR(priceList.cost11_20);
        if (cost21_30El) cost21_30El.textContent = formatCurrencyEUR(priceList.cost21_30);
        if (cost31plusEl) cost31plusEl.textContent = formatCurrencyEUR(priceList.cost31plus);
    }
}

    
/* ==========================================================
   API FUNCTIONS
========================================================== */
async function loadAppointmentFromAPI() {
    

    try {
        const response = await fetch(`${API_BASE_URL}/${guid}`, {
        method: "GET",
        headers: {
            "x-api-key": API_KEY // <--- Στέλνεις το "συνθηματικό"
        }
    });

    if (!response.ok) {

    if (response.status === 400) {
        window.location.href = "error.html?type=bad_request";
        return;
    }

    if (response.status === 404) {
        window.location.href = "error.html?type=not_found";
        return;
    }

    throw new Error(`GET failed: ${response.status}`);
}

        const data = await response.json();
        console.log("GET DATA:", data);

        populateAppointmentUI(data);
    } catch (err) {
        console.error(err);
        showPopup("Σφάλμα φόρτωσης δεδομένων από API.");
        
    }
}

async function submitToAPI(payload) {
    try {
        const response = await fetch(`${API_BASE_URL}/${currentGuid}`, {
            method: "PUT",
            headers: {
            "Content-Type": "application/json",
            "x-api-key": API_KEY // <--- Στέλνεις το "συνθηματικό"
        },
            body: JSON.stringify(payload)
        });

        let data = null;

        try {
            data = await response.json();
        } catch {
            data = null;
        }

        return {
            ok: response.ok,
            httpStatus: response.status,
            data: data
        };
    } catch (err) {
        console.error(err);

        return {
            ok: false,
            httpStatus: 0,
            data: null,
            networkError: true
        };
    }
}


/* ==========================================================
   FORM SUBMIT
========================================================== */
const submitForm = document.getElementById("submitForm");

submitForm.addEventListener("click", async () => {
    if (deliveryDate.value.trim() === "") {
        showPopup("Επιλέξτε ημερομηνία παράδοσης.");
        return;
    }

    const selectedRadio = document.querySelector("input[name='deliveryMethod']:checked");

    if (!selectedRadio) {
        showPopup("Επιλέξτε τρόπο παράδοσης.");
        return;
    }

    const isDelivery = selectedRadio.value === "address";
    const isRampPickup = selectedRadio.value === "ramp";

    if (isDelivery && !newAddressSection.classList.contains("hidden")) {
        if (!validateNewAddressFields()) {
            return;
        }
    }

    const notesEl = document.getElementById("notes");
    const customerServiceNotesEl = document.getElementById("customerServiceNotes");

    let finalNotes = notesEl ? notesEl.value : "";

    if (customerService.checked && customerServiceNotesEl && customerServiceNotesEl.value.trim() !== "") {
        finalNotes = customerServiceNotesEl.value.trim();
    }

    const payload = {
    requested_delivery_date: deliveryDate.value,
    pickup_type: isRampPickup ? "RampPickup" : "Delivery",
    requested_delivery_area: isDelivery ? (document.getElementById("new_region")?.value || null) : null,
    requested_delivery_city: isDelivery ? (document.getElementById("new_city")?.value || null) : null,
    requested_delivery_address: isDelivery ? (document.getElementById("new_street")?.value || null) : null,
    requested_delivery_address_number: null,
    requested_delivery_zip_code: isDelivery ? (document.getElementById("new_zip")?.value || null) : null,
    requested_branch_code: isDelivery ? (document.getElementById("new_code")?.value || null) : null,
    request_customer_service: customerService.checked,
    notes: finalNotes || null,
    extra_storage_cost: Number((currentStorageCost || 0).toFixed(2))
    };

    console.log("PUT PAYLOAD:", payload);

    
    if (!currentGuid) {
    console.error("currentGuid is missing before PUT");
    showPopup("Δεν βρέθηκε έγκυρο appointment GUID.");
    return;
}
    
    
    
    const result = await submitToAPI(payload);
    console.log("PUT RESULT:", result);

    if (result.networkError) {
    showPopup("Δεν ήταν δυνατή η επικοινωνία με τον server.");
    return;
    }

    if (!result.ok) {
    if (result.httpStatus === 400) {
        showPopup(result.data?.message || "Λείπουν ή είναι μη έγκυρα στοιχεία παράδοσης.");
        return;
    }

    if (result.httpStatus === 404) {
        showPopup(result.data?.message || "Το ραντεβού δεν βρέθηκε.");
        return;
    }

    if (result.httpStatus === 409) {
        showPopup(result.data?.message || "Το ραντεβού έχει ήδη υποβληθεί.");
        return;
    }

    if (result.httpStatus === 410) {
        showPopup(result.data?.message || "Το ραντεβού έχει ήδη παραδοθεί.");
        return;
    }

    if (result.httpStatus === 422) {
        showPopup(result.data?.message || "Το ραντεβού έχει ήδη επιβεβαιωθεί.");
        return;
    }

    if (result.httpStatus === 500) {
        showPopup(result.data?.error || "Παρουσιάστηκε σφάλμα στον server.");
        return;
    }

    showPopup(`Αποτυχία αποθήκευσης (HTTP ${result.httpStatus}).`);
    return;
}
    

    const businessCode = result.data?.statusCode;
    const businessMessage = result.data?.message || "";

    let successAddress = "";

    if (isRampPickup) {
    successAddress = "Παραλαβή από ράμπα αποθήκης";
    } else {
    const region = document.getElementById("new_region")?.value || "";
    const city = document.getElementById("new_city")?.value || "";
    const street = document.getElementById("new_street")?.value || "";
    const zip = document.getElementById("new_zip")?.value || "";

    const typedAddress = `${street}, ${zip} ${city}, ${region}`.replace(/\s+/g, " ").trim();

    if (typedAddress && typedAddress !== ", ,") {
        successAddress = typedAddress;
    } else {
        successAddress = document.getElementById("defaultAddressText")?.innerText?.trim() || "-";
    }
}
   if (businessCode === 2100) {
    window.location.href =
        `success.html?date=${encodeURIComponent(deliveryDate.value)}&address=${encodeURIComponent(successAddress)}`;
    return;
}



if (businessCode === 4600) {
    showPopup(businessMessage || "Η αποθήκευση δεν ολοκληρώθηκε λόγω επιχειρησιακού ελέγχου.");
    return;
}

showPopup(businessMessage || "Η αποθήκευση ολοκληρώθηκε με μη αναμενόμενη απόκριση.");
});


/* ==========================================================
   INIT
========================================================== */
loadAppointmentFromAPI();

//updateStorageCostMessage(2.88);