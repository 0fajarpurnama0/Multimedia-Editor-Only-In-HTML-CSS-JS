const { createFFmpeg, fetchFile } = FFmpeg;
const ffmpeg = createFFmpeg({ log: true });

const upload = document.getElementById('upload');
const fileListDisplay = document.getElementById('file-list');
const mergeBtn = document.getElementById('merge-btn');
const message = document.getElementById('message');
const video = document.getElementById('video-element');
// NEW: Grab the download button
const downloadBtn = document.getElementById('download-btn');

let selectedFiles = [];
let draggedIndex = null;

// 1. Initialize FFmpeg
const init = async () => {
    message.innerText = 'Loading Engine...';
    await ffmpeg.load();
    message.innerText = 'Ready.';
};
init();

// 2. Function to render the draggable list
const renderFileList = () => {
    fileListDisplay.innerHTML = ''; 
    
    selectedFiles.forEach((file, index) => {
        const div = document.createElement('div');
        div.className = 'file-item';
        div.draggable = true;
        div.innerHTML = `<span class="drag-handle">☰</span> ${index + 1}. ${file.name}`;

        div.addEventListener('dragstart', (e) => {
            draggedIndex = index;
            setTimeout(() => div.classList.add('dragging'), 0); 
        });

        div.addEventListener('dragend', () => {
            div.classList.remove('dragging');
        });

        div.addEventListener('dragover', (e) => {
            e.preventDefault(); 
        });

        div.addEventListener('drop', (e) => {
            e.preventDefault();
            const targetIndex = index;
            
            if (draggedIndex === targetIndex) return; 

            const draggedFile = selectedFiles[draggedIndex];
            selectedFiles.splice(draggedIndex, 1); 
            selectedFiles.splice(targetIndex, 0, draggedFile);

            renderFileList();
        });

        fileListDisplay.appendChild(div);
    });
};

// 3. Handle File Selection
upload.addEventListener('change', (e) => {
    const newFiles = Array.from(e.target.files);
    selectedFiles = selectedFiles.concat(newFiles);
    
    // NEW: Hide the download button and video if user adds more files
    downloadBtn.style.display = 'none';
    video.style.display = 'none';

    if (selectedFiles.length < 2) {
        fileListDisplay.innerHTML = '<span style="color:red">Please select at least 2 videos.</span>';
        mergeBtn.disabled = true;
        return;
    }

    renderFileList(); 
        
    mergeBtn.disabled = false;
    message.innerText = `${selectedFiles.length} videos ready to merge. Drag to reorder.`;
});

// 4. The Merge Logic
mergeBtn.addEventListener('click', async () => {
    if (!ffmpeg.isLoaded()) return;

    mergeBtn.disabled = true;
    message.innerText = 'Merging... (This might take a moment)';
    downloadBtn.style.display = 'none'; // Hide button during new merge

    let listContent = '';
    
    for (let i = 0; i < selectedFiles.length; i++) {
        const fname = `input${i}.mp4`;
        ffmpeg.FS('writeFile', fname, await fetchFile(selectedFiles[i]));
        listContent += `file '${fname}'\n`;
    }

    ffmpeg.FS('writeFile', 'list.txt', listContent);

    // Run Concat
    await ffmpeg.run('-f', 'concat', '-safe', '0', '-i', 'list.txt', '-c', 'copy', 'output.mp4');

    // Read and Output
    const data = ffmpeg.FS('readFile', 'output.mp4');
    const url = URL.createObjectURL(new Blob([data.buffer], { type: 'video/mp4' }));
    
    video.src = url;
    video.style.display = 'block';
    
    // NEW: Setup and show the download button
    downloadBtn.href = url;
    downloadBtn.download = 'merged_video.mp4';
    downloadBtn.style.display = 'inline-block';

    message.innerText = 'Merge Complete!';
    mergeBtn.disabled = false;

    // Cleanup Memory
    for (let i = 0; i < selectedFiles.length; i++) {
        ffmpeg.FS('unlink', `input${i}.mp4`);
    }
    ffmpeg.FS('unlink', 'list.txt');
    ffmpeg.FS('unlink', 'output.mp4');
});