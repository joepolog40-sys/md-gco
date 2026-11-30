#!/usr/bin/env python3
"""Extraire une partie d'instrument d'un enregistrement et la relever en MIDI, calée sur la grille du chant.

Seules les NOTES sont gardées : l'audio séparé est un fichier de travail, à supprimer ensuite.
Le .mid s'importe dans la feuille MD : ✏️ sur la section → « 🎹 Ajouter une partie MIDI… ».

  pip install --break-system-packages demucs librosa soundfile pretty_midi mir_eval onnxruntime resampy
  pip install --break-system-packages --no-deps basic-pitch

  python3 extraire_partie.py chant.mp3 --piste other --bpm 82 --debut 23.41 --mesures 8 --sortie refrain.mid
    --piste  : other (claviers, guitares, nappes) | bass | vocals | drums
    --debut  : seconde exacte du 1er temps de la section dans l'enregistrement
"""
import argparse, json, logging, os, subprocess, sys, tempfile

def main():
    a = argparse.ArgumentParser()
    a.add_argument('audio'); a.add_argument('--piste', default='other')
    a.add_argument('--bpm', type=float, required=True); a.add_argument('--debut', type=float, required=True)
    a.add_argument('--mesures', type=int, required=True); a.add_argument('--temps', type=int, default=4)
    a.add_argument('--sortie', required=True)
    o = a.parse_args()
    per = 60 / o.bpm; fin = o.debut + o.mesures * o.temps * per
    work = tempfile.mkdtemp(prefix='md-midi-')
    # 1. découper la section (+ 2 s de marge de chaque côté) puis séparer les instruments
    import librosa, soundfile as sf
    marge = 2.0; t0 = max(0.0, o.debut - marge)
    y, sr = librosa.load(o.audio, sr=44100, mono=False, offset=t0, duration=fin - t0 + marge)
    extrait = os.path.join(work, 'extrait.wav'); sf.write(extrait, y.T if y.ndim > 1 else y, sr)
    subprocess.run([sys.executable, '-m', 'demucs', '-n', 'htdemucs', '-o', work, extrait], check=True)
    piste = os.path.join(work, 'htdemucs', 'extrait', o.piste + '.wav')
    # 2. notes (Basic Pitch, modèle ONNX)
    logging.disable(logging.WARNING)
    from basic_pitch.inference import predict
    from basic_pitch import ICASSP_2022_MODEL_PATH
    mp = str(ICASSP_2022_MODEL_PATH); mp = mp if mp.endswith('.onnx') else mp.replace('/nmp', '/nmp.onnx')
    _, pm, _ = predict(piste, mp, onset_threshold=0.5, frame_threshold=0.3, minimum_note_length=80)
    # 3. calage sur la grille (doubles croches), en temps depuis le début de la section
    q = 0.25; lim = o.mesures * o.temps; notes = {}
    for n in pm.instruments[0].notes:
        b = (n.start - (o.debut - t0)) / per
        if b < -0.12 or b >= lim: continue
        bq = round(max(0, b) / q) * q; d = min(max(q, round((n.end - n.start) / per / q) * q), lim - bq)
        notes.setdefault((bq, n.pitch), [bq, d, int(n.pitch), int(n.velocity)])
    N = sorted(notes.values())
    # 4. retirer les harmoniques (octave, douzième…) d'une note grave attaquée en même temps
    def harmonique(n):
        return any(l[0] <= n[0] < l[0] + l[1] and l[0] >= n[0] - 0.5 and n[2] - l[2] in (12, 19, 24, 28, 31) for l in N if l[2] < n[2])
    N = [n for n in N if not harmonique(n)]
    # 5. fichier MIDI au tempo du chant
    import pretty_midi
    out = pretty_midi.PrettyMIDI(initial_tempo=o.bpm); ins = pretty_midi.Instrument(0, name=o.piste)
    for b, d, m, v in N: ins.notes.append(pretty_midi.Note(velocity=v, pitch=m, start=b * per, end=(b + d) * per))
    out.instruments.append(ins); out.write(o.sortie)
    print(json.dumps({'notes': len(N), 'sortie': o.sortie, 'travail': work}))

if __name__ == '__main__':
    main()
