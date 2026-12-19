/* VSL: autoplays muted as a preview under a big play button; the click restarts it from 0 with sound.
   Same pattern as the U365 page (Phil 2026-12-18). Without JavaScript the video keeps its normal controls. */
(function () {
  var v = document.querySelector("#vsl video"); if (!v) return;
  var b = document.createElement("button");
  b.type = "button"; b.className = "vsl-cover"; b.setAttribute("aria-label", "Play the video with sound");
  b.innerHTML = '<span class="big-play"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5v17l15-8.5z"/></svg></span><span class="big-label">Click to play with sound</span>';
  v.parentNode.appendChild(b);
  v.controls = false; v.muted = true; v.loop = true;
  var p = v.play(); if (p) p.catch(function () {});
  b.addEventListener("click", function () {
    b.remove(); v.loop = false; v.currentTime = 0; v.muted = false; v.controls = true; v.play();
  });
})();
