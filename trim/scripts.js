/**
 * VIDEO TRIMMER ENGINE (HTML5 + FFmpeg.wasm)
 */

const { createFFmpeg, fetchFile } = FFmpeg;
const ffmpeg = createFFmpeg({ log: true });

// UI Element Selectors
const video = document.getElementById('video-element');
const upload = document.getElementById('upload');
const slider = document.getElementById('slider-container');
const trimBtn = document.getElementById('trim-btn');
const message = document.getElementById('message');
const valStart = document.getElementById('val-start');
const valEnd = document.getElementById('val-end');
const downloadLink = document.getElementById('download-link');

let fileData = null;

/**
 * 1. INITIALIZE FFMPEG
 */
const initFFmpeg = async () => {
    try {
        message.innerText = 'Loading FFmpeg Engine...';
        await ffmpeg.load();
        message.innerText = 'Engine Ready.';
        trimBtn.disabled = false;
    } catch (err) {
        message.innerText = 'Error loading FFmpeg. Check console.';
        console.error(err);
    }
};
initFFmpeg();

/**
 * 2. INITIALIZE SLIDER (noUiSlider)
 */
noUiSlider.create(slider, {
    start: [0, 10], // Initial dummy values
    connect: true,
    range: { 'min': 0, 'max': 10 },
    step: 0.01,
    tooltips: false
});
slider.setAttribute('disabled', true); // Disable until video loads

/**
 * 3. FILE UPLOAD HANDLER
 */
upload.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    fileData = file;
    const url = URL.createObjectURL(file);
    video.src = url;
    downloadLink.style.display = 'none';
    message.innerText = 'Video loaded. Set your trim range.';
});

/**
 * 4. VIDEO METADATA HANDLER
 * Triggered when video duration is known
 */
video.addEventListener('loadedmetadata', () => {
    const duration = video.duration;

    // Update slider to match video length
    slider.noUiSlider.updateOptions({
        range: { 'min': 0, 'max': duration },
        start: [0, duration]
    });
    slider.removeAttribute('disabled');
    
    valStart.value = 0;
    valEnd.value = duration.toFixed(2);
});

/**
 * 5. SLIDER -> UI BINDING
 * When slider moves, update input boxes and video frame
 */
slider.noUiSlider.on('update', (values, handle) => {
    const value = parseFloat(values[handle]);
    
    if (handle === 0) {
        valStart.value = value.toFixed(2);
    } else {
        valEnd.value = value.toFixed(2);
    }
});

// Seek video preview when dragging slider
slider.noUiSlider.on('slide', (values, handle) => {
    video.currentTime = parseFloat(values[handle]);
    video.pause();
});

/**
 * 6. INPUT BOX -> SLIDER BINDING (Precision Editing)
 * When user types a number, update the slider and video frame
 */
[valStart, valEnd].forEach((input, handle) => {
    input.addEventListener('change', function() {
        let newVal = parseFloat(this.value);
        let currentValues = slider.noUiSlider.get().map(Number);
        const duration = video.duration;

        // Validation: Clamp to video duration
        if (newVal < 0) newVal = 0;
        if (newVal > duration) newVal = duration;

        // Validation: Prevent handles from crossing
        if (handle === 0 && newVal >= currentValues[1]) {
            newVal = currentValues[1] - 0.1;
        } else if (handle === 1 && newVal <= currentValues[0]) {
            newVal = currentValues[0] + 0.1;
        }

        this.value = newVal.toFixed(2);

        // Update Slider handles
        let setArray = [null, null];
        setArray[handle] = newVal;
        slider.noUiSlider.set(setArray);

        // Update Video Preview
        video.currentTime = newVal;
    });
});

/**
 * 7. THE TRIM ACTION (FFmpeg Execution)
 */
trimBtn.addEventListener('click', async () => {
    if (!fileData || !ffmpeg.isLoaded()) return;

    trimBtn.disabled = true;
    message.innerText = 'Processing... Please wait.';

    const start = valStart.value;
    const end = valEnd.value;
    const duration = (parseFloat(end) - parseFloat(start)).toFixed(2);

    // Write file to FFmpeg's Virtual File System
    const inputName = 'input.mp4';
    const outputName = 'output.mp4';
    ffmpeg.FS('writeFile', inputName, await fetchFile(fileData));

    /**
     * COMMAND EXPLAINED:
     * -ss : Start time (placed before -i for faster seeking)
     * -i  : Input file
     * -t  : Duration to cut
     * -c copy : Stream Copy (Fastest, no re-encoding)
     */
    await ffmpeg.run(
        '-ss', start,
        '-i', inputName,
        '-t', duration,
        '-c', 'copy',
        outputName
    );

    // Read resulting file
    const data = ffmpeg.FS('readFile', outputName);
    
    // Create download URL
    const blob = new Blob([data.buffer], { type: 'video/mp4' });
    const url = URL.createObjectURL(blob);
    
    downloadLink.href = url;
    downloadLink.style.display = 'inline-block';
    message.innerText = 'Trim complete!';
    trimBtn.disabled = false;
    
    // Cleanup virtual FS to save memory
    ffmpeg.FS('unlink', inputName);
    ffmpeg.FS('unlink', outputName);
});