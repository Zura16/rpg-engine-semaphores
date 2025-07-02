
#Dungeon game build configuration
#computer settings
CC = gcc
CFLAGS = -Wall -Wextra -pedantic
LDFLAGS = -lrt -pthread

#Build targets
all: game barbarian wizard rogue

#Main game executable (This requires dungeon.o)
game: game.c dungeon.o
	$(CC) $(CFLAGS) -o game game.c dungeon.o $(LDFLAGS)

#character executables
barbarian: barbarian.c
	$(CC) $(CFLAGS) -o barbarian barbarian.c $(LDFLAGS)

wizard: wizard.c
	$(CC) $(CFLAGS) -o wizard wizard.c $(LDFLAGS)

rogue: rogue.c
	$(CC) $(CFLAGS) -o rogue rogue.c $(LDFLAGS)

#clean build artifacts (This preserves dungeon.o)
clean:
	rm -f game barbarian wizard rogue
