import React, { useState } from 'react';
import { Check, Code } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { basePath } from '../../../utils/api/basePath';

export interface RawButtonProps {
  isPublicView: boolean;
  snippetId: string;
  fragmentId: string;
  shareId?: string;
}

const RawButton: React.FC<RawButtonProps> = ({ isPublicView, snippetId, fragmentId, shareId }) => {
  const { t: translate } = useTranslation('components/common/buttons');
  const [isOpenRaw, setIsOpenRaw] = useState(false);

  const handleOpenRaw = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      if (shareId) {
        window.open(`${basePath}/api/share/${shareId}/${fragmentId}/raw`, '_blank');
      } else if (isPublicView) {
        window.open(`${basePath}/api/public/snippets/${snippetId}/${fragmentId}/raw`, '_blank');
      } else {
        window.open(`${basePath}/api/snippets/${snippetId}/${fragmentId}/raw`, '_blank');
      }
    } catch (err) {
      console.error('Failed to open raw: ', err);
    }
      
    setIsOpenRaw(true);
    setTimeout(() => setIsOpenRaw(false), 2000);
  };

  return (
    <button
      onClick={handleOpenRaw}
      className="p-1 bg-light-surface dark:bg-dark-surface rounded-md 
        hover:bg-light-hover dark:hover:bg-dark-hover transition-colors text-light-text dark:text-dark-text"
      title={translate('rawButton.title')}
    >
      {isOpenRaw ? (
        <Check size={16} className="text-light-primary dark:text-dark-primary" />
      ) : (
        <Code size={16} className="text-light-text dark:text-dark-text" />
      )}
    </button>
  );
};

export default RawButton;