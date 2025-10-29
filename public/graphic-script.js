// Получаем контейнер
const graphicContainer = document.getElementById('graphic-container');

// Функция, которая делает любой элемент перетаскиваемым (перемещает его)
function makeDraggable(element) {
    let initialOffsetX, initialOffsetY;

    d3.select(element)
      .call(d3.drag()
        .on("start", function(event) {
          d3.select(this).raise().classed("active", true);
          const transform = d3.select(this).style("transform");
          const matrix = new DOMMatrix(transform);
          initialOffsetX = event.x - matrix.m41;
          initialOffsetY = event.y - matrix.m42;
        })
        .on("drag", function(event) {
          const newX = event.x - initialOffsetX;
          const newY = event.y - initialOffsetY;
          d3.select(this).style("transform", `translate(${newX}px, ${newY}px)`);
        })
        .on("end", function(event) {
          d3.select(this).classed("active", false);
        })
    );
}

// Функция для создания и настройки рычажков изменения размера (для всех 4 сторон)
function makeResizable(room) {
    const handles = [
        { class: 'top-handle' },
        { class: 'right-handle' },
        { class: 'bottom-handle' },
        { class: 'left-handle' }
    ];
    
    // Переменные для хранения начальных значений
    let initialX, initialY, initialWidth, initialHeight;
    let initialMouseX, initialMouseY;

    handles.forEach(handleInfo => {
        const handle = document.createElement('div');
        handle.className = `resize-handle ${handleInfo.class}`;
        room.appendChild(handle);
        
        d3.select(handle)
            .call(d3.drag()
                .on("start", function(event) {
                    event.sourceEvent.stopPropagation();
                    d3.select(this).classed("dragging", true); 
                    d3.select(this).classed("active", true);

                    const transform = d3.select(room).style("transform");
                    const matrix = new DOMMatrix(transform);
                    initialX = matrix.m41;
                    initialY = matrix.m42;
                    initialWidth = parseFloat(d3.select(room).style("width"));
                    initialHeight = parseFloat(d3.select(room).style("height"));

                    initialMouseX = event.sourceEvent.pageX;
                    initialMouseY = event.sourceEvent.pageY;
                })
                .on("drag", function(event) {
                    const d3Room = d3.select(room);
                    const currentMouseX = event.sourceEvent.pageX;
                    const currentMouseY = event.sourceEvent.pageY;

                    // Вычисляем общее смещение мыши от начальной точки
                    const deltaX = currentMouseX - initialMouseX;
                    const deltaY = currentMouseY - initialMouseY;
                    
                    let newWidth = initialWidth;
                    let newHeight = initialHeight;
                    let newX = initialX;
                    let newY = initialY;

                    switch (handleInfo.class) {
                        case 'right-handle':
                            newWidth = initialWidth + deltaX;
                            break;
                        case 'bottom-handle':
                            newHeight = initialHeight + deltaY;
                            break;
                        case 'top-handle':
                            newHeight = initialHeight - deltaY;
                            newY = initialY + deltaY;
                            break;
                        case 'left-handle':
                            newWidth = initialWidth - deltaX;
                            newX = initialX + deltaX;
                            break;
                    }

                    // Добавляем проверку на минимальный размер, чтобы комната не исчезала
                    if (newWidth < 50) newWidth = 50;
                    if (newHeight < 50) newHeight = 50;
                    
                    d3Room.style("width", `${newWidth}px`);
                    d3Room.style("height", `${newHeight}px`);
                    d3Room.style("transform", `translate(${newX}px, ${newY}px)`);
                })
                .on("end", function(event) {
                    d3.select(this).classed("dragging", false);
                    d3.select(this).classed("active", false);
                })
            );
    });
}

// Добавляем обработчик двойного клика, чтобы создавать предметы
graphicContainer.addEventListener('dblclick', (e) => {
    const newItem = document.createElement('div');
    newItem.className = 'graphic-item';
    newItem.textContent = 'Новая вещь';

    newItem.style.transform = `translate(${e.offsetX}px, ${e.offsetY}px)`;
    graphicContainer.appendChild(newItem);
    
    makeDraggable(newItem);
});

// Получаем кнопку для комнат
const addRoomBtn = document.getElementById('add-room-btn');

// Добавляем обработчик клика для создания комнаты
addRoomBtn.addEventListener('click', () => {
    const newRoom = document.createElement('div');
    newRoom.className = 'room';
    newRoom.textContent = 'Новая комната';
    
    newRoom.style.transform = `translate(50px, 50px)`;
    newRoom.style.width = '200px';
    newRoom.style.height = '200px';

    graphicContainer.appendChild(newRoom);

    makeDraggable(newRoom);
    makeResizable(newRoom);
});
