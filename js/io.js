const IO = (() => {
  function exportData() {
    const data = Store.exportState();
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pokopia-rooms-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function importData() {
    const input = document.getElementById("import-input");
    input.value = "";
    input.click();
  }

  function setup() {
    document.getElementById("export-btn").addEventListener("click", exportData);
    document.getElementById("import-btn").addEventListener("click", importData);

    document.getElementById("import-input").addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (evt) => {
        try {
          const data = JSON.parse(evt.target.result);
          Store.importState(data);
          Render.renderConfigInputs();
          alert("导入成功！");
        } catch (err) {
          alert("导入失败: " + err.message);
        }
      };
      reader.readAsText(file);
    });

    document.getElementById("reset-btn").addEventListener("click", () => {
      if (confirm("确定要重置所有房间分配吗？此操作不可撤销。")) {
        Store.resetAll();
      }
    });
  }

  return { setup };
})();
