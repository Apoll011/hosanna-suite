/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Button, Input } from "@hosanna/ui";
import { useI18n } from "@/src/lib/i18n";
import React, { useEffect, useRef, useState } from "react";

interface FolderFormProps {
  initialName?: string;
  onSubmit: (name: string) => Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
  title?: string;
}

const validateFolderName = (name: string, t: (key: string) => string): string | undefined => {
  const trimmedName = name.trim();

  if (!trimmedName) {
    return t("forms.folderNameRequired");
  }
  if (trimmedName.length < 2) {
    return t("forms.folderNameMin");
  }

  return undefined;
};

export const FolderForm: React.FC<FolderFormProps> = ({
  initialName = "",
  onSubmit,
  onCancel,
  isLoading = false,
  title,
}) => {
  const { t } = useI18n();
  const nameInputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string | undefined>();

  useEffect(() => {
    nameInputRef.current?.focus();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const validationError = validateFolderName(name, t);

    if (validationError) {
      setError(validationError);
      return;
    }

    await onSubmit(name.trim());
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setName(e.target.value);

    if (error) {
      setError(undefined);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <Input
        ref={nameInputRef}
        label={t("forms.folderName")}
        placeholder={t("forms.folderNamePlaceholder")}
        error={error}
        value={name}
        onChange={handleChange}
        disabled={isLoading}
      />

      <div className="flex items-center justify-end gap-3 mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={isLoading}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" variant="primary" isLoading={isLoading}>
          {title ?? t("forms.createFolder")}
        </Button>
      </div>
    </form>
  );
};
