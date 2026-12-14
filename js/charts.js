const Charts = {
    renderHorizontalBars(container, items) {
        if (!container) return;
        container.innerHTML = '';

        items.forEach(item => {
            const row = document.createElement('div');
            row.className = 'svg-bar-row';
            row.innerHTML = `
                <div class="svg-bar-label" title="${item.label}">${item.label}</div>
                <div class="svg-bar-track">
                    <div class="svg-bar-fill" style="width: 0%;" data-target="${item.pct}%"></div>
                </div>
                <div class="svg-bar-val">${item.valueText}</div>
            `;
            container.appendChild(row);
        });

        requestAnimationFrame(() => {
            container.querySelectorAll('.svg-bar-fill').forEach(fill => {
                fill.style.width = fill.dataset.target;
            });
        });
    }
};