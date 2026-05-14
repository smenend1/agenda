"use strict";

/**
 * Gestor Escolar PWA
 * - Persistencia per curs a LocalStorage.
 * - Importacio massiva CSV amb FileReader.
 * - Calcul automatic de mitjana ponderada.
 * - Exportacio professional a Excel i PDF.
 */

const STORAGE_KEY = "gestor_escolar_pwa_v1";

const COURSES = {
  matematicas_3eso: "Matematiques 3r ESO",
  tecnologia_2eso: "Tecnologia 2n ESO",
  tecnologia_4eso: "Tecnologia 4t ESO",
  robotica_3eso: "Robotica 3r ESO"
};

const DEFAULT_COLUMNS = [
  { id: crypto.randomUUID(), name: "Avaluacio 1", weight: 33.33 },
  { id: crypto.randomUUID(), name: "Avaluacio 2", weight: 33.33 },
  { id: crypto.randomUUID(), name: "Avaluacio 3", weight: 33.34 }
];

const courseSelect = document.getElementById("courseSelect");
const courseTitle = document.getElementById("courseTitle");
const summaryText = document.getElementById("summaryText");
const tableHead = document.getElementById("tableHead");
const tableBody = document.getElementById("tableBody");
const csvInput = document.getElementById("csvInput");

const addStudentBtn = document.getElementById("addStudentBtn");
const addColumnBtn = document.getElementById("addColumnBtn");
const exportExcelBtn = document.getElementById("exportExcelBtn");
const exportPdfBtn = document.getElementById("exportPdfBtn");

let appState = loadState();
let currentCourseId = courseSelect.value;

init();

/**
 * Inicialitza l'aplicacio.
 */
function init() {
  ensureCourseExists(currentCourseId);
  render();

  courseSelect.addEventListener("change", handleCourseChange);
  addStudentBtn.addEventListener("click", handleAddStudent);
  addColumnBtn.addEventListener("click", handleAddColumn);
  csvInput.addEventListener("change", handleCsvImport);
  exportExcelBtn.addEventListener("click", exportToExcel);
  exportPdfBtn.addEventListener("click", exportToPdf);

  registerServiceWorker();
}

/**
 * Carrega dades des de LocalStorage.
 */
function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (!saved) {
      return { courses: {} };
    }

    const parsed = JSON.parse(saved);
    return parsed && parsed.courses ? parsed : { courses: {} };
  } catch (error) {
    console.error("Error llegint LocalStorage:", error);
    return { courses: {} };
  }
}

/**
 * Desa l'estat complet a LocalStorage.
 */
function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
}

/**
 * Crea l'estructura d'un curs si encara no existeix.
 */
function ensureCourseExists(courseId) {
  if (!appState.courses[courseId]) {
    appState.courses[courseId] = {
      columns: structuredClone(DEFAULT_COLUMNS),
      students: []
    };

    saveState();
  }
}

/**
 * Retorna el curs actualment seleccionat.
 */
function getCurrentCourse() {
  ensureCourseExists(currentCourseId);
  return appState.courses[currentCourseId];
}

/**
 * Canvia de curs i refresca la taula.
 */
function handleCourseChange(event) {
  currentCourseId = event.target.value;
  ensureCourseExists(currentCourseId);
  render();
}

/**
 * Afegeix un alumne manualment.
 */
function handleAddStudent() {
  const name = prompt("Nom de l'alumne:");

  if (!name || !name.trim()) {
    return;
  }

  addStudent(name.trim());
}

/**
 * Afegeix una nova columna d'avaluacio.
 */
function handleAddColumn() {
  const course = getCurrentCourse();
  const columnName = prompt("Nom de la nova avaluacio:", `Avaluacio ${course.columns.length + 1}`);

  if (!columnName || !columnName.trim()) {
    return;
  }

  course.columns.push({
    id: crypto.randomUUID(),
    name: columnName.trim(),
    weight: 0
  });

  course.students.forEach((student) => {
    student.grades[course.columns.at(-1).id] = "";
  });

  saveState();
  render();
}

/**
 * Importa alumnes des d'un CSV.
 * Formats valids:
 * - Laura Garcia
 * - Laura,Garcia
 */
function handleCsvImport(event) {
  const file = event.target.files[0];

  if (!file) {
    return;
  }

  if (!file.name.toLowerCase().endsWith(".csv")) {
    alert("Selecciona un arxiu .csv valid.");
    csvInput.value = "";
    return;
  }

  const reader = new FileReader();

  reader.onload = function (loadEvent) {
    const content = String(loadEvent.target.result || "");
    const names = parseCsvNames(content);

    if (names.length === 0) {
      alert("No s'han trobat alumnes valids al CSV.");
      csvInput.value = "";
      return;
    }

    names.forEach(addStudent);
    csvInput.value = "";

    alert(`${names.length} alumne(s) importat(s) correctament.`);
  };

  reader.onerror = function () {
    alert("No s'ha pogut llegir l'arxiu CSV.");
    csvInput.value = "";
  };

  reader.readAsText(file, "UTF-8");
}

/**
 * Converteix el CSV simple en una llista de noms.
 */
function parseCsvNames(content) {
  return content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean);

      return parts.length > 1 ? parts.join(" ") : parts[0];
    })
    .filter(Boolean);
}

/**
 * Afegeix un alumne al curs actual.
 */
function addStudent(name) {
  const course = getCurrentCourse();

  const grades = {};
  course.columns.forEach((column) => {
    grades[column.id] = "";
  });

  course.students.push({
    id: crypto.randomUUID(),
    name,
    grades
  });

  saveState();
  render();
}

/**
 * Renderitza l'aplicacio completa.
 */
function render() {
  const course = getCurrentCourse();

  courseTitle.textContent = COURSES[currentCourseId];
  summaryText.textContent = `${course.students.length} alumne(s) registrat(s)`;

  renderTableHead(course);
  renderTableBody(course);
}

/**
 * Renderitza capcaleres i pesos editables.
 */
function renderTableHead(course) {
  tableHead.innerHTML = "";

  const nameRow = document.createElement("tr");
  const weightRow = document.createElement("tr");

  const nameHeader = document.createElement("th");
  nameHeader.className = "sticky-col";
  nameHeader.rowSpan = 2;
  nameHeader.textContent = "Alumne";
  nameRow.appendChild(nameHeader);

  course.columns.forEach((column) => {
    const th = document.createElement("th");

    const input = document.createElement("input");
    input.value = column.name;
    input.title = "Nom de l'avaluacio";

    input.addEventListener("input", (event) => {
      column.name = event.target.value;
      saveState();
    });

    th.appendChild(input);
    nameRow.appendChild(th);

    const weightTh = document.createElement("th");

    const weightInput = document.createElement("input");
    weightInput.className = "weight-input";
    weightInput.type = "number";
    weightInput.min = "0";
    weightInput.max = "100";
    weightInput.step = "0.01";
    weightInput.value = column.weight;
    weightInput.title = "Pes percentual";

    weightInput.addEventListener("input", (event) => {
      column.weight = normalizeNumber(event.target.value);
      saveState();
      renderTableBody(course);
    });

    weightTh.append("Pes % ");
    weightTh.appendChild(weightInput);
    weightRow.appendChild(weightTh);
  });

  const averageHeader = document.createElement("th");
  averageHeader.rowSpan = 2;
  averageHeader.textContent = "Mitjana ponderada";
  nameRow.appendChild(averageHeader);

  const qualitativeHeader = document.createElement("th");
  qualitativeHeader.rowSpan = 2;
  qualitativeHeader.textContent = "Qualitatiu";
  nameRow.appendChild(qualitativeHeader);

  const actionsHeader = document.createElement("th");
  actionsHeader.rowSpan = 2;
  actionsHeader.textContent = "Accions";
  nameRow.appendChild(actionsHeader);

  tableHead.appendChild(nameRow);
  tableHead.appendChild(weightRow);
}

/**
 * Renderitza alumnes, notes i resultats.
 */
function renderTableBody(course) {
  tableBody.innerHTML = "";

  course.students.forEach((student) => {
    const tr = document.createElement("tr");

    const nameTd = document.createElement("td");
    nameTd.className = "sticky-col";

    const nameInput = document.createElement("input");
    nameInput.className = "student-name-input";
    nameInput.value = student.name;

    nameInput.addEventListener("input", (event) => {
      student.name = event.target.value;
      saveState();
    });

    nameTd.appendChild(nameInput);
    tr.appendChild(nameTd);

    course.columns.forEach((column) => {
      const gradeTd = document.createElement("td");

      const gradeInput = document.createElement("input");
      gradeInput.className = "grade-input";
      gradeInput.type = "number";
      gradeInput.min = "0";
      gradeInput.max = "10";
      gradeInput.step = "0.01";
      gradeInput.value = student.grades[column.id] ?? "";

      gradeInput.addEventListener("input", (event) => {
        const value = event.target.value;

        student.grades[column.id] = value === "" ? "" : clamp(normalizeNumber(value), 0, 10);

        saveState();
        updateResultCells(tr, course, student);
      });

      gradeTd.appendChild(gradeInput);
      tr.appendChild(gradeTd);
    });

    const averageTd = document.createElement("td");
    averageTd.className = "result-cell average-cell";
    tr.appendChild(averageTd);

    const qualitativeTd = document.createElement("td");
    qualitativeTd.className = "result-cell qualitative-cell";
    tr.appendChild(qualitativeTd);

    const actionsTd = document.createElement("td");

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "delete-btn";
    deleteBtn.textContent = "Eliminar";

    deleteBtn.addEventListener("click", () => {
      const confirmed = confirm(`Eliminar ${student.name}?`);

      if (!confirmed) {
        return;
      }

      course.students = course.students.filter((item) => item.id !== student.id);
      saveState();
      render();
    });

    actionsTd.appendChild(deleteBtn);
    tr.appendChild(actionsTd);

    tableBody.appendChild(tr);
    updateResultCells(tr, course, student);
  });
}

/**
 * Actualitza nomes les cel.les de mitjana i qualitatiu d'una fila.
 */
function updateResultCells(row, course, student) {
  const average = calculateWeightedAverage(course, student);
  const averageCell = row.querySelector(".average-cell");
  const qualitativeCell = row.querySelector(".qualitative-cell");

  averageCell.textContent = average === null ? "-" : average.toFixed(2);

  const qualitative = average === null ? "-" : getQualitativeGrade(average);
  qualitativeCell.innerHTML = `<span class="qualitative">${qualitative}</span>`;
}

/**
 * Calcula la mitjana ponderada utilitzant nomes notes numeriques valides.
 */
function calculateWeightedAverage(course, student) {
  let weightedSum = 0;
  let totalWeight = 0;

  course.columns.forEach((column) => {
    const grade = normalizeNumber(student.grades[column.id]);
    const weight = normalizeNumber(column.weight);

    if (!Number.isNaN(grade) && grade >= 0 && grade <= 10 && weight > 0) {
      weightedSum += grade * weight;
      totalWeight += weight;
    }
  });

  if (totalWeight === 0) {
    return null;
  }

  return weightedSum / totalWeight;
}

/**
 * Converteix una nota numerica en qualificacio qualitativa.
 */
function getQualitativeGrade(value) {
  if (value <= 4.75) return "NA";
  if (value <= 6.85) return "AS";
  if (value <= 8.75) return "AN";
  return "AE";
}

/**
 * Exporta el curs actual a Excel.
 */
function exportToExcel() {
  const course = getCurrentCourse();

  const rows = course.students.map((student) => {
    const average = calculateWeightedAverage(course, student);

    const row = {
      Alumne: student.name
    };

    course.columns.forEach((column) => {
      row[`${column.name} (${column.weight}%)`] = student.grades[column.id] ?? "";
    });

    row["Mitjana ponderada"] = average === null ? "" : Number(average.toFixed(2));
    row["Qualitatiu"] = average === null ? "" : getQualitativeGrade(average);

    return row;
  });

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();

  XLSX.utils.book_append_sheet(workbook, worksheet, COURSES[currentCourseId].slice(0, 31));

  const safeName = COURSES[currentCourseId]
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");

  XLSX.writeFile(workbook, `${safeName}_notes.xlsx`);
}

/**
 * Exporta l'area principal a PDF.
 */
function exportToPdf() {
  const element = document.getElementById("printArea");

  const options = {
    margin: 8,
    filename: `${COURSES[currentCourseId]} - notes.pdf`,
    image: {
      type: "jpeg",
      quality: 0.98
    },
    html2canvas: {
      scale: 2,
      useCORS: true
    },
    jsPDF: {
      unit: "mm",
      format: "a4",
      orientation: "landscape"
    }
  };

  html2pdf().set(options).from(element).save();
}

/**
 * Normalitza nombres amb punt o coma decimal.
 */
function normalizeNumber(value) {
  if (value === null || value === undefined || value === "") {
    return NaN;
  }

  return Number(String(value).replace(",", "."));
}

/**
 * Limita un nombre entre minim i maxim.
 */
function clamp(value, min, max) {
  if (Number.isNaN(value)) {
    return "";
  }

  return Math.min(Math.max(value, min), max);
}

/**
 * Registra el Service Worker per al funcionament PWA basic.
 */
function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) {
    return;
  }

  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("service-worker.js")
      .catch((error) => console.error("Service Worker no registrat:", error));
  });
}
