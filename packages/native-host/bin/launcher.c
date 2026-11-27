#include <limits.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>

static const char *runtime_path(void) {
  if (access("/opt/homebrew/bin/node", X_OK) == 0) return "/opt/homebrew/bin/node";
  return "/usr/local/bin/node";
}

int main(int argc, char **argv) {
  char executable[PATH_MAX];
  char root[PATH_MAX];
  char script[PATH_MAX];
  char *bin;
  char *slash;
  if (!realpath(argv[0], executable)) return 127;
  strncpy(root, executable, sizeof(root) - 1);
  root[sizeof(root) - 1] = '\0';
  bin = strrchr(root, '/');
  if (!bin) return 127;
  *bin = '\0';
  slash = strrchr(root, '/');
  if (!slash) return 127;
  *slash = '\0';
  if (snprintf(script, sizeof(script), "%s/dist/index.js", root) >= (int)sizeof(script)) return 127;
  setenv("YTDLP_PATH", access("/opt/homebrew/bin/yt-dlp", X_OK) == 0 ? "/opt/homebrew/bin/yt-dlp" : "/usr/local/bin/yt-dlp", 1);
  setenv("FFMPEG_PATH", access("/opt/homebrew/bin/ffmpeg", X_OK) == 0 ? "/opt/homebrew/bin/ffmpeg" : "/usr/local/bin/ffmpeg", 1);
  char *node_argv[4] = { (char *)"node", script, argc > 1 ? argv[1] : NULL, NULL };
  execv(runtime_path(), node_argv);
  return 127;
}
