import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

export async function shareReportFile(
  filename: string,
  mimeType: string,
  contents: string,
): Promise<void> {
  const file = new File(Paths.cache, filename);
  await file.write(contents);
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("Native file sharing is not available on this device");
  }
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: filename });
}
