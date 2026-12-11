const form=document.getElementById("setup-checklist");
const boxes=[...form.querySelectorAll('input[type="checkbox"]')];
function update(){const n=boxes.filter(b=>b.checked).length;document.getElementById("setup-progress").value=n;document.getElementById("setup-count").textContent=n+" of "+boxes.length+" complete";}
form.addEventListener("change",update);form.addEventListener("submit",e=>e.preventDefault());update();
