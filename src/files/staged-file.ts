import { One } from "one";

type TemporaryFile = InstanceType<typeof One.FileSystem.File>;

export async function withStagedFile<T>(
  name: string,
  use: (file: TemporaryFile) => Promise<T>,
): Promise<T> {
  const {
    Directory,
    File,
    getDirectories,
    makeDirectory,
    delete: remove,
  } = One.FileSystem;
  const temporary = new Directory(
    getDirectories().temporary,
    `onyxia-file-export-${crypto.randomUUID()}`,
  );
  const source = new File(
    `${temporary.uri.replace(/\/$/, "")}/${encodeURIComponent(name)}`,
  );
  await makeDirectory(temporary.uri);
  try {
    return await use(source);
  } finally {
    // Temporary cleanup must not turn a committed external export into a retry.
    await remove(temporary.uri).catch(() => {});
  }
}
