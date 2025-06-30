#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <sys/mman.h>
#include <fcntl.h>
#include <sys/wait.h>
#include <semaphore.h>
#include "dungeon_info.h"

extern void Run_Dungeon(pid_t wizard, pid_t rogue, pid_t barbarian);


