const { createFFmpeg, fetchFile } = FFmpeg;
const ffmpeg = createFFmpeg({ log: true });

const upload = document.getElementById('upload');
const fileListDisplay = document.getElementById('file-list');
const mergeBtn = document.getElementById('merge-btn');
const message = document.getElementById('message');
const video = document.getElementById('video-element');

let selectedFiles = [];

// 1. Initialize FFmpeg
const init = async () => {
    message.innerText = 'Loading Engine...';
    await ffmpeg.load();
    message.innerText = 'Ready.';
};
init();

// 2. Handle File Selection
upload.addEventListener('change', (e) => {
    selectedFiles = Array.from(e.target.files);
    
    if (selectedFiles.length < 2) {
        fileListDisplay.innerHTML = '<span style="color:red">Please select at least 2 videos.</span>';
        mergeBtn.disabled = true;
        return;
    }

    // Display list names
    fileListDisplay.innerHTML = selectedFiles
        .map((f, i) => `<div class="file-item">${i + 1}. ${f.name}</div>`)
        .join('');
        
    mergeBtn.disabled = false;
    message.innerText = `${selectedFiles.length} videos ready to merge.`;
});

// 3. The Merge Logic
mergeBtn.addEventListener('click', async () => {
    if (!ffmpeg.isLoaded()) return;

    mergeBtn.disabled = true;
    message.innerText = 'Merging... (This might take a moment)';

    // A. Write all files to memory & Build list.txt content
    let listContent = '';
    
    for (let i = 0; i < selectedFiles.length; i++) {
        const fname = `input${i}.mp4`;
        // Write the video file to memory
        ffmpeg.FS('writeFile', fname, await fetchFile(selectedFiles[i]));
        // Add entry to list.txt string
        listContent += `file '${fname}'\n`;
    }

    // B. Write the list.txt file to memory
    ffmpeg.FS('writeFile', 'list.txt', listContent);

    // C. Run FFmpeg Concatenation Command
    // -f concat : Use the concat format
    // -safe 0   : Allow reading absolute paths (standard requirement for concat)
    // -i list.txt : Input the list file
    // -c copy   : Stream Copy (Instant join, no re-encoding)
    await ffmpeg.run('-f', 'concat', '-safe', '0', '-i', 'list.txt', '-c', 'copy', 'output.mp4');

    // D. Read Result & Play
    const data = ffmpeg.FS('readFile', 'output.mp4');
    const url = URL.createObjectURL(new Blob([data.buffer], { type: 'video/mp4' }));
    
    video.src = url;
    video.style.display = 'block';
    message.innerText = 'Merge Complete!';
    mergeBtn.disabled = false;

    // Cleanup (Important for memory management!)
    for (let i = 0; i < selectedFiles.length; i++) {
        ffmpeg.FS('unlink', `input${i}.mp4`);
    }
    ffmpeg.FS('unlink', 'list.txt');
    ffmpeg.FS('unlink', 'output.mp4');
});