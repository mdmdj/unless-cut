import type { Dispatch, SetStateAction } from 'react';
import { memo, useCallback } from 'react';
import { FaCheck, FaRegTimesCircle } from 'react-icons/fa';
import { useTranslation } from 'react-i18next';

import type { HdrPreviewMode } from '../../../common/compatPlayback';
import type { FFprobeStream } from '../../../common/ffprobe';
import Button from './Button';
import PlaybackStreamSelector from './PlaybackStreamSelector';
import VolumeControl from './VolumeControl';
import styles from './PlaybackControls.module.css';
import { primaryTextColor } from '../colors';


export interface PlaybackControlsProps {
  compatPlayerEnabled: boolean,
  compatPlayerRequired: boolean,
  isRotationSet: boolean,
  hdrPreviewAvailable: boolean,
  hdrPreviewMode: HdrPreviewMode,
  onToggleHdrPreview: () => void,
  mediaSourceQualityLabel: string,
  onCycleMediaSourceQuality: () => void,
  onHideCompatPlayerClick: () => void,

  mpvSidecarOpen: boolean,
  onMpvOpen: () => void,
  onMpvClose: () => void,

  playbackVolume: number,
  setPlaybackVolume: Dispatch<SetStateAction<number>>,
  onToggleMutedClick: () => void,

  showPlaybackStreamSelector: boolean,
  subtitleStreams: FFprobeStream[],
  videoStreams: FFprobeStream[],
  audioStreams: FFprobeStream[],
  activeSubtitleStreamIndex?: number | undefined,
  activeVideoStreamIndex?: number | undefined,
  activeAudioStreamIndexes: Set<number>,
  onActiveSubtitleChange: (a?: number | undefined) => void,
  onActiveVideoStreamChange: (a?: number | undefined) => void,
  onActiveAudioStreamsChange: (a: Set<number>) => void,

  overlay?: boolean,
}

function PlaybackControls({
  compatPlayerEnabled,
  compatPlayerRequired,
  isRotationSet,
  hdrPreviewAvailable,
  hdrPreviewMode,
  onToggleHdrPreview,
  mediaSourceQualityLabel,
  onCycleMediaSourceQuality,
  onHideCompatPlayerClick,
  mpvSidecarOpen,
  onMpvOpen,
  onMpvClose,
  playbackVolume,
  setPlaybackVolume,
  onToggleMutedClick,
  showPlaybackStreamSelector,
  subtitleStreams,
  videoStreams,
  audioStreams,
  activeSubtitleStreamIndex,
  activeVideoStreamIndex,
  activeAudioStreamIndexes,
  onActiveSubtitleChange,
  onActiveVideoStreamChange,
  onActiveAudioStreamsChange,
  overlay = false,
}: PlaybackControlsProps) {
  const { t } = useTranslation();

  const onMpvOpenClick = useCallback(() => onMpvOpen(), [onMpvOpen]);
  const onMpvCloseClick = useCallback(() => onMpvClose(), [onMpvClose]);

  const engineLabel = t(isRotationSet ? 'Rotation preview' : 'FFmpeg-assisted playback');

  return (
    <div className={`no-user-select ${styles['playback']} ${overlay ? styles['overlay'] : ''}`}>
      <Button
        onClick={onMpvOpenClick}
        title={t('Open the mpv sidecar, or sync it to the current position')}
        style={{ color: mpvSidecarOpen ? primaryTextColor : undefined }}
      >
        mpv
        {mpvSidecarOpen && <FaCheck style={{ marginLeft: '.3em', fontSize: '.7em' }} />}
      </Button>

      {mpvSidecarOpen && (
        <Button onClick={onMpvCloseClick} title={t('Close the mpv sidecar')}>
          <FaRegTimesCircle style={{ verticalAlign: 'middle' }} />
        </Button>
      )}

      {compatPlayerEnabled && (
        <div className={styles['engine']}>
          <span className={styles['engineLabel']}>{engineLabel}</span>

          <Button onClick={onCycleMediaSourceQuality} title={t('Select playback quality')}>
            {mediaSourceQualityLabel}
          </Button>

          {hdrPreviewAvailable && (
            <Button onClick={onToggleHdrPreview} title={t('Toggle HDR/SDR preview')}>
              {hdrPreviewMode === 'hdr' ? 'HDR' : 'SDR'}
            </Button>
          )}

          {!compatPlayerRequired && (
            <Button onClick={onHideCompatPlayerClick} title={t('Hide the FFmpeg-assisted preview')}>
              <FaRegTimesCircle style={{ verticalAlign: 'middle' }} />
            </Button>
          )}
        </div>
      )}

      <VolumeControl playbackVolume={playbackVolume} setPlaybackVolume={setPlaybackVolume} onToggleMutedClick={onToggleMutedClick} />

      {showPlaybackStreamSelector && (
        <div className={styles['streamSelector']}>
          <PlaybackStreamSelector
            subtitleStreams={subtitleStreams}
            videoStreams={videoStreams}
            audioStreams={audioStreams}
            activeSubtitleStreamIndex={activeSubtitleStreamIndex}
            activeVideoStreamIndex={activeVideoStreamIndex}
            activeAudioStreamIndexes={activeAudioStreamIndexes}
            onActiveSubtitleChange={onActiveSubtitleChange}
            onActiveVideoStreamChange={onActiveVideoStreamChange}
            onActiveAudioStreamsChange={onActiveAudioStreamsChange}
          />
        </div>
      )}
    </div>
  );
}

export default memo(PlaybackControls);
