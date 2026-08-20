/* 电机临港·AI生活助手 —— 数据管理页
   发起人（零编程基础）开学实勘后，在这里增/删/改点位：
   - 点"保存到本浏览器"：立即生效（存在这台电脑的浏览器里）
   - 点"导出 kb.json"：下载合并后的数据文件，重新上传到托管平台即可让所有访客生效
   - 点"导入 kb.json"：把导出的文件再导回来（换电脑/换浏览器时用）
*/
(function () {
  "use strict";

  var listEl = document.getElementById("kbList");
  var searchEl = document.getElementById("search");
  var catFilterEl = document.getElementById("catFilter");
  var statsEl = document.getElementById("stats");

  var editingId = null;   // 正在编辑的条目 id（新增时为 null）
  var kb = null;          // 当前合并后的知识库
  var onlyPending = false; // 只看待实勘

  // ---------- 加载 ----------
  async function load() {
    kb = await window.SDJU.loadKB();
    kb._baseIds = (kb.items || []).map(function (i) { return i.id; });
    fillCatFilter();
    render();
  }

  function fillCatFilter() {
    var cats = Array.from(new Set((kb.items || []).map(function (i) { return i.category; }))).sort();
    var html = '<option value="">全部类别</option>';
    cats.forEach(function (c) { html += '<option value="' + esc(c) + '">' + esc(c) + "</option>"; });
    catFilterEl.innerHTML = html;
  }

  // ---------- 渲染 ----------
  function render() {
    var kw = (searchEl.value || "").trim().toLowerCase();
    var cat = catFilterEl.value;
    var list = (kb.items || []).filter(function (i) {
      if (cat && i.category !== cat) return false;
      if (onlyPending && i.verified) return false;
      if (!kw) return true;
      var hay = (i.question + " " + (i.answer || "") + " " + (i.keywords || []).join(" ")).toLowerCase();
      return hay.indexOf(kw) >= 0;
    });
    document.getElementById("btnPending").textContent = onlyPending ? "🧭 全部条目" : "🧭 只看待实勘";
    document.getElementById("btnPending").classList.toggle("on", onlyPending);

    var verified = (kb.items || []).filter(function (i) { return i.verified; }).length;
    statsEl.innerHTML =
      "共 <b>" + (kb.items || []).length + "</b> 条 · 已核实 <b>" + verified + "</b> 条 · 待核实 <b>" + ((kb.items || []).length - verified) + "</b> 条" +
      (kb.meta && kb.meta.version ? " · 知识库版本 " + kb.meta.version : "");

    if (!list.length) {
      listEl.innerHTML = '<div class="empty">没有符合条件的条目。换个关键词试试，或点右上角「新增条目」。</div>';
      return;
    }
    listEl.innerHTML = list.map(function (i) {
      var vBadge = i.verified
        ? '<span class="v-badge yes">已核实</span>'
        : '<span class="v-badge no">待核实</span>';
      var confBadge = i.conf
        ? '<span class="v-badge" style="background:#eef2ff;color:#4338ca">' + (i.conf === "h" ? "高置信" : i.conf === "m" ? "中置信" : "待确认") + "</span>"
        : "";
      var addrLine = i.addr ? '<div class="kw">📍 ' + esc(i.addr) + "</div>" : "";
      return (
        '<div class="kb-item" data-id="' + esc(i.id) + '">' +
          '<div class="row1"><span class="cat">' + esc(i.category || "其他") + "</span>" + vBadge + confBadge +
            (i.source ? '<span style="font-size:11px;color:#9ca3af">' + esc(i.source) + "</span>" : "") + "</div>" +
          '<div class="q">' + esc(i.question) + "</div>" +
          addrLine +
          '<div class="a">' + esc(i.answer) + "</div>" +
          '<div class="kw">关键词：' + esc((i.keywords || []).join("、")) + "</div>" +
          '<div class="ops">' +
            '<button class="btn ghost" data-act="edit">编辑</button>' +
            '<button class="btn ghost" data-act="dup">复制新增</button>' +
            '<button class="btn danger" data-act="del">删除</button>' +
          "</div>" +
        "</div>"
      );
    }).join("");
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  // ---------- 本机覆盖保存 ----------
  function saveOverrides() {
    var overrides = [];
    (kb.items || []).forEach(function (i) { overrides.push(i); });
    // 与页面加载时的基础版对比：当时有、现在没有的 → 标记删除
    var mergedIds = new Set((kb.items || []).map(function (i) { return i.id; }));
    (kb._baseIds || []).forEach(function (id) {
      if (!mergedIds.has(id)) overrides.push({ id: id, _deleted: true });
    });
    localStorage.setItem(window.SDJU.LS_KB, JSON.stringify(overrides));
  }

  // 重新加载并合并覆盖（在新增/修改/删除后调用）
  async function reload() {
    window.SDJU.resetKB(); // 强制重新加载
    kb = await window.SDJU.loadKB();
    kb._baseIds = (kb.items || []).map(function (i) { return i.id; });
    fillCatFilter();
    render();
  }

  // ---------- 编辑弹窗 ----------
  function openEdit(item) {
    editingId = item ? item.id : null;
    var form = document.getElementById("form");
    form.reset();
    if (item) {
      document.getElementById("fCategory").value = item.category || "";
      document.getElementById("fAddr").value = item.addr || "";
      document.getElementById("fKeywords").value = (item.keywords || []).join("，");
      document.getElementById("fQuestion").value = item.question || "";
      document.getElementById("fAnswer").value = item.answer || "";
      document.getElementById("fVerified").checked = !!item.verified;
      document.getElementById("fSource").value = item.source || "";
    } else {
      // 新增：默认把筛选的类别带上
      document.getElementById("fCategory").value = catFilterEl.value || "";
      document.getElementById("fAddr").value = "";
      document.getElementById("fVerified").checked = false;
      document.getElementById("fSource").value = "实勘新增";
    }
    document.getElementById("modalTitle").textContent = item ? "编辑条目" : "新增条目";
    document.getElementById("mask").classList.add("show");
  }

  function saveFromForm() {
    var cat = document.getElementById("fCategory").value.trim() || "其他";
    var kws = document.getElementById("fKeywords").value.split(/[,，、;；\s]+/).filter(Boolean);
    var q = document.getElementById("fQuestion").value.trim();
    var a = document.getElementById("fAnswer").value.trim();
    if (!q || !a) { toast("问题和答案都要填哦"); return; }

    var item;
    if (editingId) {
      item = (kb.items || []).find(function (i) { return i.id === editingId; });
      if (!item) return;
    } else {
      // 生成新 id：k + 时间戳
      item = { id: "k" + Date.now().toString(36) };
      kb.items.push(item);
    }
    item.category = cat;
    item.keywords = kws;
    item.question = q;
    item.answer = a;
    var addr = document.getElementById("fAddr").value.trim();
    if (addr) item.addr = addr; else delete item.addr;
    item.verified = document.getElementById("fVerified").checked;
    item.source = document.getElementById("fSource").value.trim() || "实勘新增";

    saveOverrides();
    document.getElementById("mask").classList.remove("show");
    reload().then(function () {
      toast("已保存到本浏览器 ✓（要让所有访客看到，记得点「导出 kb.json」重新上传）");
    });
  }

  // ---------- 导出 / 导入 ----------
  function exportKB() {
    var out = {
      meta: Object.assign({}, kb.meta || {}, {
        version: bumpVersion((kb.meta && kb.meta.version) || "0.0.0"),
        updated: new Date().toISOString().slice(0, 7),
        note: "从数据管理页导出的知识库，含实勘核实结果。"
      }),
      items: (kb.items || []).map(function (i) {
        var c = Object.assign({}, i);
        delete c._deleted;
        return c;
      }),
      greetings: kb.greetings || []
    };
    var blob = new Blob([JSON.stringify(out, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "kb.json";
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    toast("已导出 kb.json，拿去替换 data/kb.json 并重新上传即可。");
  }

  function bumpVersion(v) {
    var m = String(v).match(/^(\d+)\.(\d+)\.(\d+)/);
    if (!m) return v + ".1";
    return m[1] + "." + m[2] + "." + (Number(m[3]) + 1);
  }

  function importKB(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(reader.result);
        if (!data || !Array.isArray(data.items)) throw new Error("格式不对：缺少 items");
        // 导入的内容整体替换本机覆盖（含新增/修改/删除标记）
        var overrides = data.items.map(function (i) { return Object.assign({}, i); });
        localStorage.setItem(window.SDJU.LS_KB, JSON.stringify(overrides));
        toast("导入成功，已替换本机数据");
        reload();
      } catch (e) {
        toast("导入失败：" + (e.message || e));
      }
    };
    reader.readAsText(file);
  }

  // ---------- 事件 ----------
  listEl.addEventListener("click", function (e) {
    var btn = e.target.closest("button[data-act]");
    if (!btn) return;
    var id = btn.closest(".kb-item").dataset.id;
    var item = (kb.items || []).find(function (i) { return i.id === id; });
    if (!item) return;
    var act = btn.dataset.act;
    if (act === "edit") openEdit(item);
    else if (act === "dup") openEdit(Object.assign({}, item, { id: null }));
    else if (act === "del") {
      if (!confirm("确定删除「" + item.question + "」？")) return;
      kb.items = kb.items.filter(function (i) { return i.id !== id; });
      saveOverrides();
      reload().then(function () { toast("已删除 ✓"); });
    }
  });

  searchEl.addEventListener("input", render);
  catFilterEl.addEventListener("change", render);

  document.getElementById("btnAdd").addEventListener("click", function () { openEdit(null); });
  document.getElementById("btnExport").addEventListener("click", exportKB);
  document.getElementById("btnPending").addEventListener("click", function () {
    onlyPending = !onlyPending;
    render();
  });
  document.getElementById("btnImport").addEventListener("click", function () { document.getElementById("file").click(); });
  document.getElementById("file").addEventListener("change", function () {
    if (this.files && this.files[0]) importKB(this.files[0]);
    this.value = "";
  });
  document.getElementById("btnReset").addEventListener("click", function () {
    if (!confirm("确定恢复默认知识库？你实勘新增/修改的内容会被清掉（建议先导出备份）。")) return;
    localStorage.removeItem(window.SDJU.LS_KB);
    reload().then(function () { toast("已恢复默认知识库"); });
  });

  document.getElementById("btnSaveForm").addEventListener("click", saveFromForm);
  document.getElementById("btnCancelForm").addEventListener("click", function () {
    document.getElementById("mask").classList.remove("show");
  });
  document.getElementById("mask").addEventListener("click", function (e) {
    if (e.target === this) this.classList.remove("show");
  });

  // ---------- 提示 ----------
  var toastTimer = null;
  function toast(msg) {
    var t = document.querySelector(".toast");
    if (!t) { t = document.createElement("div"); t.className = "toast"; document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("show"); }, 3200);
  }

  load();
})();
