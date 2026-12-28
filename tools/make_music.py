"""Make the Side B background loop from scratch. Standard library only.

    python tools/make_music.py loop.wav
    ffmpeg -i loop.wav -b:a 96k public/audio/placeholder-loop.mp3

Four chords (Am, F, C, G), 16 seconds. Square waves play the arpeggio and
sparkle, a triangle wave plays the bass. Change CHORDS, BEAT or the seed for a new tune.
"""
import math, random, struct, sys, wave

RATE, BEAT = 22050, .25
CHORDS = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 52, 55, 59], [55, 59, 62, 66]]   # MIDI note numbers
N = int(RATE * BEAT * 64)
buf = [0.0] * N

def note(midi, start, length, volume, duty):
    """duty = square wave pulse width; 0 = triangle wave. Notes wrap round so the loop is seamless."""
    f = 440 * 2 ** ((midi - 69) / 12)
    for i in range(int(length * RATE)):
        phase = (i / RATE * f) % 1
        envelope = min(1, i / 200) * math.exp(-2.6 * i / RATE / length)
        wave_ = (1 if phase < duty else -1) * .5 if duty else 4 * abs(phase - .5) - 1
        buf[(int(start * RATE) + i) % N] += volume * envelope * wave_

pick = random.Random(5)
for s in range(64):
    c = CHORDS[(s // 16) % 4]
    note(c[[0, 2, 1, 3, 2, 1, 3, 2][s % 8]] + 12, s * BEAT, .45, .16, .25)                  # arpeggio
    if s % 8 == 0: note(c[0] - 12, s * BEAT, 1.9, .45, 0)                                    # bass
    if s % 4 == 2 and pick.random() < .7: note(pick.choice(c) + 24, s * BEAT, .8, .14, .5)   # sparkle

with wave.open(sys.argv[1], 'w') as w:
    w.setparams((1, 2, RATE, N, 'NONE', ''))
    w.writeframes(b''.join(struct.pack('<h', int(max(-1, min(1, v * .7)) * 32000)) for v in buf))
