(function(){
  "use strict";
  // 离线兜底汇率（1 单位外币 ≈ 多少 CNY），为 2026-12-08 的真实汇率，仅在接口不可用时使用
  var FALLBACK_RATES = { USD:6.6797, EUR:7.2468, GBP:8.6723, JPY:0.0416, KRW:0.0051, AUD:4.3939, HKD:0.8527, TWD:0.2017, CAD:4.6912, SGD:5.1652, CNY:1 };
  var FALLBACK_DATE = "2026-12-08";
  var SYMBOLS = { USD:"$", EUR:"€", GBP:"£", JPY:"¥", CNY:"¥", HKD:"HK$", AUD:"A$", SGD:"S$", KRW:"₩", TWD:"NT$", CAD:"C$" };
  var CYCLE_TEXT = { "30":"月付", "90":"季付", "180":"半年付", "365":"年付", "730":"两年付", "1095":"三年付" };
  var RING_LEN = 251.3;

  function $(id){ return document.getElementById(id); }
  var els = {
    price:$("price"), currency:$("currency"), dueDate:$("dueDate"), tradeDate:$("tradeDate"),
    customRate:$("customRate"), symbol:$("symbolDisplay"), pricePreview:$("priceCNYPreview"),
    finalValue:$("finalValue"), finalBox:$("finalValueBox"), origValue:$("originalCurrencyValue"),
    days:$("daysRemaining"), daily:$("dailyCost"), totalCNY:$("totalPriceCNY"),
    bar:$("progressBar"), ring:$("ringFill"), pct:$("progressText"),
    tlTrade:$("tlTrade"), tlDue:$("tlDue"),
    premium:$("premiumInput"), sale:$("salePriceInput"),
    refreshBtn:$("refreshRateBtn"), apiLabel:$("apiRateDisplay"), rateEq:$("rateEq"), rateNote:$("rateNote"),
    toast:$("toast"), copyTip:$("amountCopyTip")
  };
  var remainingCNY = 0, lastEdited = "premium", toastTimer = null;

  /* ---------- 主题 ---------- */
  var root = document.documentElement;
  function applyTheme(dark){
    root.setAttribute("data-theme", dark ? "dark" : "light");
    var btn = $("themeToggle");
    btn.setAttribute("aria-label", dark ? "切换浅色模式" : "切换深色模式");
    btn.setAttribute("aria-pressed", dark ? "true" : "false");
    btn.setAttribute("title", dark ? "当前深色，点一下切浅色" : "当前浅色，点一下切深色");
  }
  applyTheme(true);
  $("themeToggle").addEventListener("click", function(){
    applyTheme(root.getAttribute("data-theme") !== "dark");
  });

  /* ---------- 日期默认 ---------- */
  function fmt(d){ return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); }
  function blackFriday(year){
    var nov1 = new Date(year,10,1);
    var firstThu = 1 + ((4 - nov1.getDay() + 7) % 7);
    return new Date(year,10,firstThu + 21 + 1);
  }
  function nextBlackFriday(now){
    var bf = blackFriday(now.getFullYear());
    return now.getTime() < bf.getTime() ? bf : blackFriday(now.getFullYear()+1);
  }
  var today = new Date();
  els.tradeDate.value = fmt(today);
  els.dueDate.value = fmt(nextBlackFriday(today));

  /* ---------- 工具 ---------- */
  function showToast(msg){
    els.toast.textContent = msg;
    els.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function(){ els.toast.classList.remove("show"); }, 2000);
  }
  function copyText(text, done){
    function fallback(){
      var ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly",""); ta.style.position="fixed"; ta.style.opacity="0";
      document.body.appendChild(ta); ta.select();
      try{ document.execCommand("copy"); }catch(e){}
      document.body.removeChild(ta); if(done) done();
    }
    if (navigator.clipboard && window.isSecureContext){
      navigator.clipboard.writeText(text).then(function(){ if(done) done(); }).catch(fallback);
    } else fallback();
  }
  function cycleDays(){
    var r = document.querySelector('input[name="cycle"]:checked');
    return r ? parseInt(r.value,10) : 365;
  }
  function cycleText(){
    var r = document.querySelector('input[name="cycle"]:checked');
    return r ? (CYCLE_TEXT[r.value] || r.value+"天") : "年付";
  }
  function validate(el, allowNeg){
    var raw = el.value.trim();
    if (raw === ""){ el.classList.remove("invalid"); return true; }
    var v = parseFloat(raw);
    var ok = isFinite(v) && (allowNeg || v >= 0);
    el.classList.toggle("invalid", !ok);
    return ok;
  }

  /* ---------- 报价联动 ---------- */
  function fmtMoney(v){ return isFinite(v) ? v.toFixed(2) : ""; }
  function syncQuote(formatActive){
    var pRaw = els.premium.value.trim(), sRaw = els.sale.value.trim();
    els.sale.placeholder = fmtMoney(remainingCNY) || "0.00";
    if (lastEdited === "sale"){
      var s = parseFloat(sRaw);
      if (isFinite(s)){
        var p = s - remainingCNY;
        els.premium.value = fmtMoney(p);
        if (formatActive) els.sale.value = fmtMoney(s);
        paintPremium(p);
      } else { els.premium.value = ""; paintPremium(NaN); }
      return;
    }
    if (pRaw === ""){ els.sale.value = ""; paintPremium(0); return; }
    var prem = parseFloat(pRaw);
    if (isFinite(prem)){
      els.sale.value = fmtMoney(remainingCNY + prem);
      if (formatActive) els.premium.value = fmtMoney(prem);
      paintPremium(prem);
    } else { els.sale.value = ""; paintPremium(NaN); }
  }
  function paintPremium(v){
    els.premium.classList.remove("pos","neg");
    if (isFinite(v) && v > 0) els.premium.classList.add("pos");
    else if (isFinite(v) && v < 0) els.premium.classList.add("neg");
  }
  els.premium.addEventListener("input", function(){ lastEdited = "premium"; syncQuote(false); });
  els.sale.addEventListener("input", function(){ lastEdited = "sale"; validate(els.sale,false); syncQuote(false); });
  els.premium.addEventListener("blur", function(){ syncQuote(true); });
  els.sale.addEventListener("blur", function(){ syncQuote(true); });

  /* ---------- 主计算（与原版口径一致） ---------- */
  function calculate(){
    var price = parseFloat(els.price.value); price = (isFinite(price) && price >= 0) ? price : 0;
    var rate = parseFloat(els.customRate.value); rate = (isFinite(rate) && rate > 0) ? rate : 0;
    var days = cycleDays();
    var due = new Date(els.dueDate.value), trade = new Date(els.tradeDate.value);

    var total = price * rate;
    els.pricePreview.textContent = "≈ " + total.toFixed(2) + " 元";
    els.totalCNY.textContent = "¥" + total.toFixed(2);
    els.daily.textContent = "¥" + (days > 0 && rate > 0 ? (price/days*rate).toFixed(2) : "0.00");
    els.tlTrade.textContent = els.tradeDate.value ? els.tradeDate.value.replace(/-/g,"/") : "—";
    els.tlDue.textContent = els.dueDate.value ? els.dueDate.value.replace(/-/g,"/") : "—";

    if (isNaN(due.getTime()) || isNaN(trade.getTime())){
      remainingCNY = 0;
      els.finalValue.textContent = "0.00";
      els.origValue.textContent = "请填日期";
      els.days.textContent = "--";
      els.pct.textContent = "--";
      els.bar.style.width = "0%";
      els.ring.style.strokeDashoffset = RING_LEN;
      syncQuote(false);
      return;
    }
    // 剩余天数 = 到期日 − 交易日（向上取整）
    var diffDays = Math.ceil((due - trade) / 86400000);
    // 剩余价值 = 续费价格 ÷ 周期天数 × 剩余天数 × 汇率
    var valOrig = 0, valCNY = 0;
    if (diffDays > 0){ valOrig = price / days * diffDays; valCNY = valOrig * rate; }

    var pct, ringPct;
    if (diffDays <= 0){ pct = 0; ringPct = 0; }
    else if (diffDays >= days){ pct = Math.round(diffDays/days*100); ringPct = 100; }
    else { pct = Math.max(1, Math.round(diffDays/days*100)); ringPct = pct; }

    remainingCNY = valCNY;
    els.finalValue.textContent = valCNY.toFixed(2);
    els.origValue.textContent = valOrig.toFixed(2) + " " + els.currency.value;
    els.days.textContent = diffDays > 0 ? diffDays : "0";
    els.pct.textContent = pct + "%";
    els.bar.style.width = ringPct + "%";
    els.ring.style.strokeDashoffset = RING_LEN * (1 - ringPct/100);
    syncQuote(false);
  }

  /* ---------- 汇率 ---------- */
  function setRate(rate, note){
    els.customRate.value = rate.toFixed(4);
    if (note) els.rateNote.innerHTML = note;
    calculate();
  }
  // 带超时的 JSON 请求：单个接口卡住（连不上/被限速）时到点自动放弃
  function fetchJSON(url, ms){
    var ctrl = ("AbortController" in window) ? new AbortController() : null;
    var timer = null, opts = { cache:"no-store" };
    if (ctrl){
      opts.signal = ctrl.signal;
      timer = setTimeout(function(){ ctrl.abort(); }, ms);
    }
    function done(){ if (timer) clearTimeout(timer); }
    return fetch(url, opts).then(function(r){
      done();
      if (!r.ok) throw new Error("http " + r.status);
      return r.json();
    }).catch(function(e){ done(); throw e; });
  }
  // 汇率数据源：含国内镜像（npmmirror / jsDelivr 备用节点），从国内网络也能直连。
  // 全部同时发出请求，哪个先返回有效数据就用哪个——某个节点被墙/卡住也不会拖住其他节点。
  function rateSources(base){
    var lower = base.toLowerCase();
    function fromTable(key){
      return function(d){
        var v = d && d[key] ? d[key].cny : null;
        return (typeof v === "number" && v > 0) ? { rate:v, date:(d && d.date) || "" } : null;
      };
    }
    function fromRates(d){
      var v = d && d.rates ? d.rates.CNY : null;
      return (typeof v === "number" && v > 0) ? { rate:v, date:(d && d.date) || "" } : null;
    }
    function fromFloatRates(d){
      var e = d && d.cny ? d.cny : null;
      var v = e ? parseFloat(e.rate) : NaN;
      return (isFinite(v) && v > 0) ? { rate:v, date:"" } : null;
    }
    var pkg = "@fawazahmed0/currency-api@latest/v1/currencies/" + lower + ".json";
    return [
      { name:"npmmirror 国内镜像", url:"https://registry.npmmirror.com/@fawazahmed0/currency-api/latest/files/v1/currencies/" + lower + ".json", pick:fromTable(lower) },
      { name:"currency-api", url:"https://fastly.jsdelivr.net/npm/" + pkg, pick:fromTable(lower) },
      { name:"currency-api", url:"https://gcore.jsdelivr.net/npm/" + pkg, pick:fromTable(lower) },
      { name:"currency-api", url:"https://unpkg.com/" + pkg, pick:fromTable(lower) },
      { name:"currency-api", url:"https://latest.currency-api.pages.dev/v1/currencies/" + lower + ".json", pick:fromTable(lower) },
      { name:"currency-api", url:"https://cdn.jsdelivr.net/npm/" + pkg, pick:fromTable(lower) },
      { name:"ExchangeRate-API", url:"https://open.er-api.com/v6/latest/" + base, pick:fromRates },
      { name:"ExchangeRate-API", url:"https://api.exchangerate-api.com/v4/latest/" + base, pick:fromRates },
      { name:"Frankfurter（欧洲央行）", url:"https://api.frankfurter.dev/v1/latest?base=" + base + "&symbols=CNY", pick:fromRates },
      { name:"FloatRates", url:"https://www.floatrates.com/daily/" + lower + ".json", pick:fromFloatRates }
    ];
  }
  // 并行竞速：同时请求全部数据源，第一个返回有效汇率的获胜；全部失败才算失败
  function raceSources(list){
    return new Promise(function(resolve, reject){
      var left = list.length, settled = false;
      if (!left){ reject(new Error("no sources")); return; }
      list.forEach(function(s){
        fetchJSON(s.url, 9000).then(function(d){
          var v = s.pick(d);
          if (!v || typeof v.rate !== "number" || !isFinite(v.rate) || v.rate <= 0) throw new Error("bad data");
          if (!settled){ settled = true; resolve({ rate:v.rate, src:s.name, date:v.date || "" }); }
        }).catch(function(){
          left--;
          if (!left && !settled){ settled = true; reject(new Error("all sources failed")); }
        });
      });
    });
  }
  var fetchingRate = false, rateSeq = 0;
  function fetchRate(userClick){
    var base = els.currency.value;
    els.rateEq.textContent = "1 " + base + " =";
    if (base === "CNY"){ setRate(1, "人民币计价，汇率固定为 1。"); return; }
    if (userClick && fetchingRate) return; // 正在刷新时连点忽略；刷完可无限次再刷
    fetchingRate = true;
    var seq = ++rateSeq;
    els.refreshBtn.classList.add("spinning");
    els.apiLabel.textContent = "刷新中…";
    function settle(){
      if (seq !== rateSeq) return; // 期间已切换币种，按钮状态交给新请求
      fetchingRate = false;
      els.refreshBtn.classList.remove("spinning");
      els.apiLabel.textContent = "刷新汇率";
    }
    raceSources(rateSources(base)).then(function(res){
      if (seq !== rateSeq) return; // 过期结果丢弃
      var now = new Date();
      var hh = String(now.getHours()).padStart(2,"0"), mm = String(now.getMinutes()).padStart(2,"0");
      var dateTxt = res.date ? "，数据日期 " + res.date : "";
      setRate(res.rate, "已更新实时汇率：1 " + base + " ≈ " + res.rate.toFixed(4) + " CNY（来源 " + res.src + dateTxt + "，" + hh + ":" + mm + " 更新），也可手动改成你成交用的汇率。");
      if (userClick) showToast("汇率已更新");
    }).catch(function(){
      if (seq !== rateSeq) return;
      var cur = parseFloat(els.customRate.value);
      if (isFinite(cur) && cur > 0){
        // 手动刷新失败：保留当前汇率并把原因写在说明里，不再只闪一下提示
        els.rateNote.textContent = "刷新失败：几个汇率接口都没连上（多为网络受限），已保留当前汇率 " + cur.toFixed(4) + "。检查网络后再点「刷新汇率」，或直接手动填入成交汇率。";
        if (userClick) showToast("刷新失败，已保留当前汇率");
        calculate();
      } else {
        var fb = FALLBACK_RATES[base] || 0;
        if (fb > 0){
          setRate(fb, "实时汇率获取失败，已填入 " + FALLBACK_DATE + " 的参考汇率 " + fb.toFixed(4) + "，请按实际成交汇率核对修改。");
        } else { showToast("获取汇率失败"); calculate(); }
      }
    }).then(settle);
  }
  els.refreshBtn.addEventListener("click", function(){ fetchRate(true); });

  /* ---------- 事件 ---------- */
  function onInput(){ calculate(); }
  [els.price, els.dueDate, els.tradeDate, els.customRate].forEach(function(el){
    el.addEventListener("input", onInput);
    el.addEventListener("change", onInput);
  });
  els.price.addEventListener("input", function(){ validate(els.price,false); });
  els.customRate.addEventListener("input", function(){ validate(els.customRate,false); });
  document.querySelectorAll('input[name="cycle"]').forEach(function(r){ r.addEventListener("change", onInput); });
  els.currency.addEventListener("change", function(){
    els.symbol.textContent = SYMBOLS[els.currency.value] || els.currency.value;
    els.customRate.value = "";
    fetchRate(false);
  });

  els.finalBox.addEventListener("click", function(){
    copyText(els.finalValue.textContent.trim(), function(){
      els.copyTip.classList.add("show");
      setTimeout(function(){ els.copyTip.classList.remove("show"); }, 1500);
    });
  });
  els.finalBox.addEventListener("keydown", function(e){
    if (e.key === "Enter" || e.key === " "){ e.preventDefault(); els.finalBox.click(); }
  });

  /* ---------- 复制文本 ---------- */
  $("copyBtn").addEventListener("click", function(){
    var price = els.price.value || "0";
    var cur = els.currency.value;
    var rate = els.customRate.value || "0";
    var cnyPrice = (parseFloat(price) * parseFloat(rate) || 0).toFixed(2);
    var valOrig = els.origValue.textContent.split(" ")[0];
    var premium = els.premium.value === "" ? "0.00" : els.premium.value;
    var sale = els.sale.value === "" ? els.finalValue.textContent : els.sale.value;
    var md = "## VPS 剩余价值\n"
      + "- 交易日期：" + (els.tradeDate.value || "—") + "\n"
      + "- 外币汇率：1 " + cur + " ≈ " + rate + " CNY\n"
      + "- 续费价格：" + price + " " + cur + " / " + cycleText() + "（约 " + cnyPrice + " 元）\n"
      + "- 剩余天数：" + els.days.textContent + " 天（" + (els.dueDate.value || "—") + " 到期）\n"
      + "- 剩余价值：" + els.finalValue.textContent + " 元（约 " + valOrig + " " + cur + "）\n"
      + "- 溢价 / 总价：" + premium + " 元 / " + sale + " 元";
    copyText(md, function(){
      var btn = $("copyBtn"), label = $("copyBtnLabel");
      label.textContent = "已复制 ✓";
      btn.classList.add("done");
      setTimeout(function(){ label.textContent = "复制文本详情"; btn.classList.remove("done"); }, 1600);
      showToast("详情已复制，去粘贴吧");
    });
  });

  /* ---------- 生成分享图片 ---------- */
  var modal = $("imageModal"), genImg = $("generatedImage"), genUrl = "";
  function fillShareCard(){
    $("scDate").textContent = els.tradeDate.value ? els.tradeDate.value.replace(/-/g,"/") : "—";
    $("scValue").textContent = els.finalValue.textContent;
    $("scOrig").textContent = "≈ " + els.origValue.textContent;
    $("scFill").style.width = els.bar.style.width || "0%";
    var rate = els.customRate.value || "0";
    $("scPrice").textContent = (els.price.value || "0") + " " + els.currency.value + "（约 ¥" + ((parseFloat(els.price.value)||0)*(parseFloat(rate)||0)).toFixed(2) + "）";
    $("scCycle").textContent = cycleText();
    $("scDays").textContent = els.days.textContent + " 天";
    $("scDue").textContent = els.dueDate.value ? els.dueDate.value.replace(/-/g,"/") : "—";
    $("scRate").textContent = "1 " + els.currency.value + " ≈ " + rate + " CNY";
    var prem = parseFloat(els.premium.value);
    var row = $("scQuoteRow");
    if (isFinite(prem) && prem !== 0){
      row.style.display = "";
      $("scQuote").textContent = prem.toFixed(2) + " 元 / " + (els.sale.value || "—") + " 元";
    } else row.style.display = "none";
  }
  function openModal(){
    modal.classList.add("open");
    $("modalLoading").style.display = "";
    genImg.style.display = "none";
    $("modalActions").style.display = "none";
    $("modalTip").style.display = "none";
  }
  function closeModal(){
    modal.classList.remove("open");
    if (genUrl){ URL.revokeObjectURL(genUrl); genUrl = ""; }
  }
  $("closeImageModalBtn").addEventListener("click", closeModal);
  modal.addEventListener("click", function(e){ if (e.target === modal) closeModal(); });
  document.addEventListener("keydown", function(e){ if (e.key === "Escape") closeModal(); });

  function fallbackCanvasImage(){
    // 库不可用时用 Canvas 手绘简版卡片兜底
    var c = document.createElement("canvas"); c.width = 1080; c.height = 640;
    var x = c.getContext("2d");
    x.fillStyle = "#0B0B0E"; x.fillRect(0,0,1080,640);
    x.strokeStyle = "rgba(232,193,90,.5)"; x.lineWidth = 3; x.strokeRect(6,6,1068,628);
    x.fillStyle = "#A89F8D"; x.font = "700 26px sans-serif"; x.fillText("VPS 剩余价值 · RMB", 64, 84);
    x.fillStyle = "#E8C15A"; x.font = "800 130px sans-serif"; x.fillText("¥" + els.finalValue.textContent, 60, 240);
    x.font = "600 30px sans-serif"; x.fillStyle = "#EDE6D6";
    x.fillText("剩余 " + els.days.textContent + " 天 · 到期 " + (els.dueDate.value||"—"), 64, 320);
    x.fillText("续费 " + (els.price.value||"0") + " " + els.currency.value + " / " + cycleText(), 64, 380);
    x.fillText("≈ " + els.origValue.textContent, 64, 440);
    x.fillStyle = "rgba(245,240,224,.45)"; x.font = "22px sans-serif";
    x.fillText("剩余价值 = 续费价格 ÷ 周期天数 × 剩余天数 × 汇率，剩余天数 = 到期日 − 交易日（向上取整）", 64, 580);
    return new Promise(function(res){ c.toBlob(res, "image/png"); });
  }

  $("imgBtn").addEventListener("click", function(){
    fillShareCard();
    openModal();
    var node = $("shareCard");
    var done = function(blob){
      if (!blob){ closeModal(); showToast("生成出错，请重试"); return; }
      if (genUrl) URL.revokeObjectURL(genUrl);
      genUrl = URL.createObjectURL(blob);
      genImg.src = genUrl;
      $("downloadImgBtn").href = genUrl;
      $("modalLoading").style.display = "none";
      genImg.style.display = "";
      $("modalActions").style.display = "";
      $("modalTip").style.display = "";
    };
    if (window.htmlToImage && htmlToImage.toBlob){
      htmlToImage.toBlob(node, { pixelRatio: 2, cacheBust: true }).then(done).catch(function(){ fallbackCanvasImage().then(done); });
    } else {
      fallbackCanvasImage().then(done);
    }
  });

  /* ---------- 初始化 ---------- */
  els.symbol.textContent = SYMBOLS[els.currency.value] || "$";
  fetchRate(false);
  calculate();
})();
